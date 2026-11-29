/**
 * WorldScene.js — Continuous side-scrolling world (God of War-style single-shot continuation):
 *  - Zone 1: The Station (x: 0..3840)
 *  - Zone 2: The House   (x: 3840..6440)
 *  - Zone 3: The City    (x: 6440..9040, repeating concrete loop until memories are found)
 *
 * Walking through unlocked thresholds continues seamlessly with crossfading light,
 * atmosphere, and audio — no abrupt level cuts.
 */
import Phaser from 'phaser';
import Traveller from '../entities/Traveller';
import Interactable from '../entities/Interactable';
import { createControls } from '../systems/controls';
import StillnessSystem from '../systems/StillnessSystem';
import { drawGradientRect, drawBuilding, drawStar } from '../utils/draw';
import {
  stationDialogue,
  stationStillnessSpots,
  houseDialogue,
  houseStillnessSpot,
  cityDialogue,
  cityStillnessSpot,
} from '../../content/dialogue';
import { getAreaById } from '../../content/areas';
import { saveGame } from '../../save';
import bus from '../../bus';
import store from '../../store';

const WORLD_WIDTH = 9040;
const WORLD_HEIGHT = 720;
const GROUND_Y = 580;

// Zone boundaries
const HOUSE_START = 3840;
const CITY_START = 6440;

// Key coordinates
const STATION_BENCH_X = 1280;
const STATION_TUNNEL_X = 3680;
const HOUSE_DRAWING_X = 5040;
const HOUSE_LANTERN_X = 5180;
const HOUSE_CLOCK_X = 5920;
const HOUSE_DOOR_X = 6320;
const CITY_GRAFFITI_X = 7540;
const CITY_LOOP_TRIGGER_X = 8860;
const CITY_LOOP_OFFSET = 1280;

export default class WorldScene extends Phaser.Scene {
  constructor() {
    super({ key: 'WorldScene' });
  }

  create() {
    this._transitioning = false;
    this._currentZone = this._zoneForX(store.state.position?.x || 320);
    this._searchTimeStation = 0;
    this._searchTimeCity = 0;
    this._cityHintShown = false;
    this._lanternGuideTimer = 0;
    this._lanternPos = store.state.flags?.houseLanternPos ?? 0;
    this._clockSynced = false;
    this._beamGlow = 0;
    this._crowdSpeedScale = 1;
    this._cityLampFlicker = 0;
    this._fogBands = [];
    this._stationLanterns = [];
    this._cityLamps = [];
    this._dustMotes = [];
    this._crowdPool = [];

    bus.emit('scene:active', { sceneKey: 'WorldScene', area: this._currentZone });
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // --- Continuous Background & Midground Layers ---
    this._drawContinuousBackdrops();

    // --- Station Fog, Distant Train, Lanterns ---
    this._distantTrain = this._createDistantTrain();
    this._createStationFog();
    for (const lx of [420, 740, STATION_BENCH_X, 1980, 2550, 3260]) {
      this._stationLanterns.push(this._createStationLantern(lx, GROUND_Y));
    }

    // --- House Gold Light, Grain, Drawing, Shadow, Clock ---
    this._sunbeams = this.add.graphics().setDepth(2);
    this._drawHouseGoldShafts();
    this._grainOverlay = this._createHouseGrain();
    this._drawingGfx = this.add.graphics().setDepth(3);
    this._shadowGfx = this.add.graphics().setDepth(4);
    this._lanternSpotGfx = this.add.graphics().setDepth(5);
    this._clockGfx = this.add.graphics().setDepth(4);
    this._drawHouseDrawing();
    this._drawHouseLanternPos();
    this._drawHouseShadow();
    this._drawHouseClock();

    // --- City Repeating Concrete, Cold White Lamps, Graffiti, Crowd Pool, Ticket ---
    this._drawCityArchitecture();
    for (let cx = CITY_START + 220; cx < WORLD_WIDTH - 120; cx += 320) {
      this._cityLamps.push(this._createCityLamp(cx, GROUND_Y));
    }
    this._graffitiText = this.add.text(CITY_GRAFFITI_X, GROUND_Y - 126, this._desiredGraffiti(), {
      fontFamily: 'Georgia',
      fontSize: '18px',
      fontStyle: 'italic',
      color: '#aeb9c7',
    }).setOrigin(0.5).setDepth(3).setAlpha(0.75);
    this._displayedGraffiti = this._graffitiText.text;

    this._createCityCrowdPool();
    this._cityTicketGfx = this.add.graphics().setDepth(5);
    this._drawCityTicketVisual();

    // --- Tunnel & Threshold Visuals ---
    this._tunnelLight = this.add.graphics().setDepth(2);
    this._drawTunnelGlow();

    // --- Traveller ---
    const areaMeta = getAreaById(this._currentZone);
    const startX = typeof store.state.position?.x === 'number'
      ? Phaser.Math.Clamp(store.state.position.x, 40, WORLD_WIDTH - 40)
      : areaMeta.spawnX;
    this.traveller = new Traveller(this, startX, GROUND_Y);
    this.controls = createControls(this);

    // --- Camera ---
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.cameras.main.startFollow(this.traveller.rt, true, 0.08, 0.08);
    this.cameras.main.setDeadzone(100, 50);

    // --- Interactables across all 3 continuous zones ---
    this._setupInteractables();

    // --- Unified StillnessSystem across Station, House & City ---
    this.stillness = new StillnessSystem(this, {
      traveller: this.traveller,
      controls: this.controls,
      spots: [
        {
          ...stationStillnessSpots.bench,
          x: STATION_BENCH_X,
          radius: 150,
          strength: 1.55,
          memoryX: STATION_BENCH_X + 18,
          memoryY: GROUND_Y - 84,
        },
        {
          ...stationStillnessSpots.boat,
          x: 1980,
          radius: 130,
          strength: 1.0,
          memoryX: 1980,
          memoryY: GROUND_Y - 38,
        },
        {
          ...stationStillnessSpots.train,
          x: 2550,
          radius: 140,
          strength: 1.0,
          memoryX: 2550,
          memoryY: GROUND_Y - 76,
        },
        {
          ...houseStillnessSpot,
          x: 4860,
          radius: 160,
          strength: 1.15,
          memoryX: 4860,
          memoryY: GROUND_Y - 82,
        },
        {
          ...cityStillnessSpot,
          x: 7860,
          radius: 900, // Standing still anywhere in City slows crowd & reveals ticket/way
          strength: 1.0,
          memoryX: 7860,
          memoryY: GROUND_Y - 70,
        },
      ],
      onLanternBreath: (breathWave, breathRatio) => {
        for (const l of this._stationLanterns) {
          const w = Math.abs(l.x - this.traveller.x) < 340 ? 1 : 0.25;
          l.setBreath(breathWave * w, breathRatio * w);
        }
        this._beamGlow = breathWave;
        this._drawHouseGoldShafts();

        // In City, standing still slows the crowd smoothly and breathes cold white lamps
        if (this._currentZone === 'city') {
          this._crowdSpeedScale = Phaser.Math.Clamp(1 - breathRatio * 0.88, 0.12, 1);
          for (const lamp of this._cityLamps) {
            lamp.setBreath(breathWave, breathRatio);
          }
        } else {
          this._crowdSpeedScale = 1;
        }
      },
      onMemoryFormed: (spot) => {
        if (spot.id === 'station_bench_memory') {
          this._drawTunnelGlow();
        }
        if (spot.id === 'city_stillness_memory') {
          store.state.flags.cityTicketFound = true;
          this._drawCityTicketVisual();
          this._triggerGraffitiFlickerUpdate();
          saveGame('city:ticket');
        }
      },
    });

    // --- Floating atmosphere motes ---
    for (let i = 0; i < 65; i++) {
      const mx = Phaser.Math.Between(60, WORLD_WIDTH - 60);
      const isHouse = mx >= HOUSE_START && mx < CITY_START;
      const m = this.add.graphics();
      m.fillStyle(isHouse ? 0xf6d88c : 0xaabbcc, Phaser.Math.FloatBetween(0.08, 0.25));
      m.fillCircle(0, 0, Phaser.Math.FloatBetween(1, 2.5));
      m.setDepth(12);
      m.x = mx;
      m.y = Phaser.Math.Between(110, GROUND_Y - 15);
      m._dx = Phaser.Math.FloatBetween(-7, 7);
      m._dy = Phaser.Math.FloatBetween(-3, 2.5);
      this._dustMotes.push(m);
    }

    // --- Listeners ---
    this._onUiFocus = (focused) => {
      if (!this.scene || !this.scene.isActive()) return;
      if (focused) {
        this.traveller.halt();
        this.physics.world.pause();
        this.tweens.pauseAll();
        this.time.paused = true;
      } else {
        this.physics.world.resume();
        this.tweens.resumeAll();
        this.time.paused = false;
      }
    };

    this._onPuzzleSolved = ({ id }) => {
      if (id === 'house_photos') {
        this._drawHouseClock();
        this._triggerGraffitiFlickerUpdate();
      }
    };

    this._onRestart = () => {
      if (this._transitioning) return;
      this._transitioning = true;
      store.reset(true);
      this.scene.start('TitleScene');
    };

    this._onDebugJump = ({ areaId }) => {
      if (this._transitioning) return;
      const meta = getAreaById(areaId);
      if (meta.sceneKey === 'WorldScene') {
        this.traveller.isSeated = false;
        this.traveller.x = meta.spawnX;
        store.state.position = { x: meta.spawnX, y: GROUND_Y };
        this._enterZone(meta.id);
      } else {
        this._transitioning = true;
        store.state.position = { x: 400, y: GROUND_Y };
        this.scene.start(meta.sceneKey);
      }
    };

    this._onMemorySync = () => {
      this._drawTunnelGlow();
      this._drawCityTicketVisual();
    };

    bus.on('ui:focus', this._onUiFocus);
    bus.on('puzzle:solved', this._onPuzzleSolved);
    bus.on('game:restart', this._onRestart);
    bus.on('debug:jump-area', this._onDebugJump);
    bus.on('memory:found', this._onMemorySync);

    this.events.once('shutdown', () => {
      bus.off('ui:focus', this._onUiFocus);
      bus.off('puzzle:solved', this._onPuzzleSolved);
      bus.off('game:restart', this._onRestart);
      bus.off('debug:jump-area', this._onDebugJump);
      bus.off('memory:found', this._onMemorySync);
      this.stillness?.destroy();
      if (this.physics?.world) this.physics.world.resume();
      if (this.tweens) this.tweens.resumeAll();
      if (this.time) this.time.paused = false;
    });

    if (!store.state.flags?.controlsShown) {
      bus.emit('controls:show');
      store.state.flags.controlsShown = true;
    }

    bus.emit('area:entered', { area: this._currentZone, x: this.traveller.x, y: GROUND_Y });
    this.cameras.main.fadeIn(800, 10, 10, 15);
  }

  update(time, delta) {
    if (this.controls.isBlocked || this._transitioning || document.hidden) {
      this.traveller.halt();
      return;
    }

    const dt = delta / 1000;
    this.traveller.update(dt, this.controls);

    // --- Enforce locked progression thresholds seamlessly (no abrupt scene cuts) ---
    const hasBenchMem = store.state.memories.includes('station_bench_memory');
    if (!hasBenchMem && this.traveller.x > STATION_TUNNEL_X + 18) {
      this.traveller.x = STATION_TUNNEL_X + 18;
      this.traveller.halt();
    }

    const hasPhotos = store.state.puzzles.includes('house_photos');
    if (!hasPhotos && this.traveller.x > HOUSE_DOOR_X + 18) {
      this.traveller.x = HOUSE_DOOR_X + 18;
      this.traveller.halt();
    }

    // --- City endless concrete loop until needed memories are found ---
    const cityUnlocked = store.state.memories.includes('city_stillness_memory')
      && Boolean(store.state.flags?.cityTicketFound);

    if (!cityUnlocked && this.traveller.x >= CITY_LOOP_TRIGGER_X) {
      this.traveller.x -= CITY_LOOP_OFFSET;
      this.cameras.main.scrollX -= CITY_LOOP_OFFSET;
      store.state.flags.cityLooped = true;
      this._updateGraffitiIfOffscreen();
    }

    // --- Track zone transitions continuously ---
    const newZone = this._zoneForX(this.traveller.x);
    if (newZone !== this._currentZone) {
      this._enterZone(newZone);
    }

    // --- House film grain fades in smoothly only inside The House ---
    if (this._grainOverlay) {
      const inHouse = this._currentZone === 'house';
      this._grainOverlay.setAlpha(Phaser.Math.Linear(this._grainOverlay.alpha, inHouse ? 0.75 : 0, dt * 3));
    }

    // --- House clock sync on first reach ---
    if (!this._clockSynced && Math.abs(this.traveller.x - HOUSE_CLOCK_X) < 150) {
      this._clockSynced = true;
      this._syncHouseClock();
    }

    // --- Graffiti updates off-screen by story flags ---
    this._updateGraffitiIfOffscreen();

    // --- Update store position ---
    store.state.position.x = Math.round(this.traveller.x);
    store.state.position.y = GROUND_Y;

    // --- Lantern rim warmth ---
    this.traveller.warmthGlow = this._currentZone === 'house' ? 0.75 : this._currentZone === 'city' ? 0.2 : 0.45;

    // --- StillnessSystem ---
    this.stillness.update(dt);

    // --- Interactables ---
    for (const obj of this.interactables) {
      obj.update(this.traveller.x);
    }
    if (this.controls.justInteract()) {
      for (const obj of this.interactables) {
        if (obj.tryInteract()) break;
      }
    }
    if (this.controls.justUp()) {
      for (const obj of this.interactables) {
        if (obj.tryUp()) break;
      }
    }
    if (this.controls.justDown()) {
      if (this.traveller.isSeated) this.traveller.isSeated = false;
      for (const obj of this.interactables) {
        if (obj.tryDown()) break;
      }
    }

    // --- Station 40s bench lantern guide ---
    if (this._currentZone === 'station' && !hasBenchMem) {
      this._searchTimeStation += dt;
      if (this._searchTimeStation >= 40) {
        this._updateBenchGuideLight(dt);
      }
    }

    // --- City diegetic hint if stuck (~28s without Stillness ticket) ---
    if (this._currentZone === 'city' && !cityUnlocked && !this._cityHintShown) {
      this._searchTimeCity += dt;
      if (this._searchTimeCity >= 28) {
        this._cityHintShown = true;
        this._triggerDiegeticCityHint();
      }
    }

    // --- Crowd & Atmosphere ---
    this._updateCityCrowd(dt);
    if (!store.state.settings?.reducedMotion) {
      this._updateAtmosphere(dt, time);
    }
  }

  _zoneForX(x) {
    if (x < HOUSE_START) return 'station';
    if (x < CITY_START) return 'house';
    return 'city';
  }

  _enterZone(zoneId) {
    this._currentZone = zoneId;
    bus.emit('scene:active', { sceneKey: 'WorldScene', area: zoneId });
    bus.emit('area:entered', { area: zoneId, x: Math.round(this.traveller.x), y: GROUND_Y });
  }

  // ---- Graffiti Logic (flags only, off-screen or during flicker) ----

  _desiredGraffiti() {
    if (store.state.flags?.cityTicketFound) {
      return 'You were waiting';
    }
    if (store.state.flags?.cityLooped || store.state.choices?.city_empathy !== undefined) {
      return 'Someone waited';
    }
    return 'Someone is waiting';
  }

  _updateGraffitiIfOffscreen() {
    if (!this._graffitiText) return;
    const desired = this._desiredGraffiti();
    if (desired === this._displayedGraffiti) return;

    const dist = Math.abs(this.traveller.x - CITY_GRAFFITI_X);
    if (dist > 740) {
      this._displayedGraffiti = desired;
      this._graffitiText.setText(desired);
    }
  }

  _triggerGraffitiFlickerUpdate() {
    if (!this._graffitiText) return;
    const desired = this._desiredGraffiti();
    if (desired === this._displayedGraffiti) return;

    // Brief lamp flicker masks the change if on-screen
    this.tweens.add({
      targets: this._graffitiText,
      alpha: 0.08,
      duration: 140,
      yoyo: true,
      repeat: 1,
      onYoyo: () => {
        this._displayedGraffiti = desired;
        this._graffitiText.setText(desired);
      },
    });
  }

  _triggerDiegeticCityHint() {
    // Flicker nearby cold white lamp & emit gentle thought subtitle
    const nearest = this._cityLamps[Math.floor(this._cityLamps.length / 2)];
    if (nearest) {
      this.tweens.add({
        targets: nearest.glow,
        alpha: 0.15,
        duration: 160,
        yoyo: true,
        repeat: 3,
      });
    }
    bus.emit('subtitle:show', {
      speaker: 'Quiet Thought',
      text: 'The street repeats while you hurry. Stop moving for a moment and let the crowd pass.',
      side: 'center',
      duration: 5000,
    });
  }

  // ---- Interactables across all 3 zones ----

  _setupInteractables() {
    this.interactables = [];

    // STATION
    this.interactables.push(new Interactable(this, 480, GROUND_Y - 10, {
      glowColor: 0x6688cc,
      draw: (g) => {
        g.fillStyle(0x23263d, 1);
        g.fillRect(-15, -60, 30, 60);
        g.fillStyle(0x163142, 0.85);
        g.fillRect(-10, -50, 20, 15);
      },
      onInteract: () => {
        const hasTicket = store.state.clues.includes(1);
        bus.emit('dialogue:show', hasTicket ? stationDialogue.ticketMachineDone : stationDialogue.ticketMachine);
      },
    }));

    this.interactables.push(new Interactable(this, 760, GROUND_Y - 10, {
      glowColor: 0xd9b87c,
      draw: (g) => {
        g.fillStyle(0x362b22, 1);
        g.fillRect(-18, -26, 36, 26);
        g.fillStyle(0xe8dec8, 0.92);
        g.fillRect(-10, -30, 18, 5);
      },
      onInteract: () => bus.emit('dialogue:show', stationDialogue.unsignedLetter),
    }));

    this.interactables.push(new Interactable(this, STATION_BENCH_X, GROUND_Y - 10, {
      glowColor: 0xe3b868,
      promptText: '[E] / [W] Sit',
      draw: (g) => {
        g.fillStyle(0x473828, 1);
        g.fillRect(-30, -14, 60, 6);
        g.fillStyle(0x1f212b, 1);
        g.fillRect(-26, -8, 4, 18);
        g.fillRect(22, -8, 4, 18);
        g.fillStyle(0x3d3022, 1);
        g.fillRect(-30, -30, 60, 5);
      },
      onInteract: () => bus.emit('dialogue:show', stationDialogue.bench),
      onUp: () => {
        if (!this.traveller.isSeated) {
          this.traveller.isSeated = true;
          this.traveller.x = STATION_BENCH_X;
          this.traveller.halt();
        }
      },
      onDown: () => { this.traveller.isSeated = false; },
    }));

    this.interactables.push(new Interactable(this, 1980, GROUND_Y - 4, {
      glowColor: 0x8cc2d9,
      draw: (g) => {
        g.fillStyle(0x1f364a, 0.72);
        g.fillEllipse(0, 2, 74, 12);
        g.fillStyle(0xebe7dc, 0.94);
        g.fillTriangle(-8, 0, 8, 0, 0, -9);
      },
      onInteract: () => bus.emit('dialogue:show', stationDialogue.paperBoat),
    }));

    this.interactables.push(new Interactable(this, STATION_TUNNEL_X, GROUND_Y - 10, {
      glowColor: 0xd69e2e,
      draw: (g) => {
        g.fillStyle(0x1a1c29, 1);
        g.fillRect(-52, -145, 104, 145);
        g.fillStyle(0x06070c, 1);
        g.fillRoundedRect(-32, -116, 64, 116, { tl: 32, tr: 32, bl: 0, br: 0 });
      },
      onInteract: () => {
        const unlocked = store.state.memories.includes('station_bench_memory');
        bus.emit('dialogue:show', unlocked ? stationDialogue.tunnelOpen : stationDialogue.tunnelLocked);
      },
    }));

    // HOUSE
    this.interactables.push(new Interactable(this, 4600, GROUND_Y - 10, {
      glowColor: 0xe3b868,
      draw: (g) => {
        g.fillStyle(0x472f22, 1);
        g.fillRoundedRect(-28, -50, 56, 42, 8);
        g.fillStyle(0x8c5646, 0.92);
        g.fillRoundedRect(16, -29, 18, 9, 3);
      },
      onInteract: () => bus.emit('dialogue:show', houseDialogue.armchairEmpathy),
    }));

    this.interactables.push(new Interactable(this, HOUSE_DRAWING_X, GROUND_Y - 10, {
      glowColor: 0xecc94b,
      draw: () => {},
      onInteract: () => {
        bus.emit('dialogue:show', this._lanternPos === 2 ? houseDialogue.drawingCompletedByShadow : houseDialogue.drawingUnfinished);
      },
    }));

    this.interactables.push(new Interactable(this, HOUSE_LANTERN_X, GROUND_Y - 10, {
      glowColor: 0xf5cf7a,
      promptText: '[E] Shift',
      draw: (g) => {
        g.fillStyle(0x36281c, 1);
        g.fillRect(-18, -32, 36, 5);
        g.fillRect(-14, -27, 4, 27);
        g.fillRect(10, -27, 4, 27);
      },
      onInteract: () => {
        this._lanternPos = (this._lanternPos + 1) % 4;
        store.state.flags.houseLanternPos = this._lanternPos;
        this._drawHouseLanternPos();
        this._drawHouseShadow();
        if (this._lanternPos === 2) {
          if (!store.state.memories.includes('house_shadow_memory')) {
            bus.emit('memory:found', { id: 'house_shadow_memory' });
            bus.emit('whisper:heard', { id: 'house_shadow' });
          }
          bus.emit('dialogue:show', houseDialogue.shadowSolved);
        } else {
          const labels = ['far left', 'angled low', 'aligned', 'far right'];
          bus.emit('dialogue:show', houseDialogue.shadowLantern(labels[this._lanternPos]));
        }
      },
    }));

    this.interactables.push(new Interactable(this, 5680, GROUND_Y - 10, {
      glowColor: 0xf2c86b,
      promptText: '[E] Photos',
      draw: (g) => {
        g.fillStyle(0x3f2d1e, 1);
        g.fillRect(-48, -72, 96, 7);
        for (let i = 0; i < 4; i++) {
          g.fillStyle(0x241a12, 1);
          g.fillRect(-40 + i * 22, -96, 16, 22);
          g.fillStyle(0xd9be8c, 0.55);
          g.fillRect(-38 + i * 22, -94, 12, 18);
        }
      },
      onInteract: () => bus.emit('puzzle:photo-open'),
    }));

    this.interactables.push(new Interactable(this, HOUSE_CLOCK_X, GROUND_Y - 10, {
      glowColor: 0xe6be6a,
      draw: () => {},
      onInteract: () => {
        this._syncHouseClock();
        const { hours, minutes } = store.state.flags.houseClockTime;
        const ts = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
        bus.emit('dialogue:show', store.state.puzzles.includes('house_photos') ? houseDialogue.clockSolved(ts) : houseDialogue.clockLocked(ts));
      },
    }));

    this.interactables.push(new Interactable(this, HOUSE_DOOR_X, GROUND_Y - 10, {
      glowColor: 0xdce6f2,
      draw: (g) => {
        g.fillStyle(0x231b15, 1);
        g.fillRect(-28, -124, 56, 124);
        g.fillStyle(0xdce6f2, 0.14);
        g.fillRect(-22, -116, 44, 114);
      },
      onInteract: () => {
        const solved = store.state.puzzles.includes('house_photos');
        bus.emit('dialogue:show', solved ? houseDialogue.doorwayOpen : houseDialogue.doorwayLocked);
      },
    }));

    // CITY
    this.interactables.push(new Interactable(this, 7220, GROUND_Y - 10, {
      glowColor: 0xd9a75a,
      draw: (g) => {
        // Spilled paper bag & oranges on concrete step
        g.fillStyle(0x6b5641, 1);
        g.fillRect(-14, -14, 18, 12);
        g.fillStyle(0xd97a2b, 0.9);
        g.fillCircle(8, -4, 4);
        g.fillCircle(16, -3, 3.5);
      },
      onInteract: () => bus.emit('dialogue:show', cityDialogue.empathyStep),
    }));

    this.interactables.push(new Interactable(this, CITY_GRAFFITI_X, GROUND_Y - 10, {
      glowColor: 0xc2d0e0,
      draw: () => {},
      onInteract: () => bus.emit('dialogue:show', cityDialogue.graffiti(this._displayedGraffiti)),
    }));

    const enterSchool = () => {
      if (this._transitioning) return;
      const unlocked = store.state.memories.includes('city_stillness_memory') && Boolean(store.state.flags?.cityTicketFound);
      if (!unlocked) {
        bus.emit('dialogue:show', cityDialogue.loopExitLocked);
        return;
      }
      this._transitioning = true;
      this.cameras.main.fadeOut(500, 10, 10, 15);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        store.state.position = { x: 400, y: GROUND_Y };
        this.scene.start('SchoolScene');
      });
    };

    this.interactables.push(new Interactable(this, 8920, GROUND_Y - 10, {
      glowColor: 0x8fbc8f,
      promptText: '[E] / [W] Onward',
      draw: (g) => {
        g.fillStyle(0x1f242c, 1);
        g.fillRect(-26, -110, 52, 110);
        g.fillStyle(0x8fbc8f, 0.16);
        g.fillRect(-18, -98, 36, 98);
      },
      onInteract: () => {
        const unlocked = store.state.memories.includes('city_stillness_memory') && Boolean(store.state.flags?.cityTicketFound);
        bus.emit('dialogue:show', unlocked ? cityDialogue.loopExitOpen : cityDialogue.loopExitLocked);
      },
      onUp: enterSchool,
    }));
  }

  // ---- Visual Helpers ----

  _drawContinuousBackdrops() {
    const sky = this.add.graphics().setDepth(-30);
    // Station sky
    drawGradientRect(sky, 0, 0, HOUSE_START, WORLD_HEIGHT, 0x070815, 0x181c33, 36);
    for (let i = 0; i < 80; i++) {
      drawStar(sky, Phaser.Math.Between(0, HOUSE_START), Phaser.Math.Between(0, 340), Phaser.Math.FloatBetween(0.6, 2), 0xffffff, 0.35);
    }
    // House interior warm backdrop
    drawGradientRect(sky, HOUSE_START, 0, CITY_START - HOUSE_START, WORLD_HEIGHT, 0x17110b, 0x2e2214, 36);
    // City cold white concrete sky
    drawGradientRect(sky, CITY_START, 0, WORLD_WIDTH - CITY_START, WORLD_HEIGHT, 0x0d1016, 0x1e242e, 36);

    // Midground buildings (Station & City)
    const mid = this.add.graphics().setDepth(-20);
    let bx = -20;
    while (bx < HOUSE_START) {
      const bw = Phaser.Math.Between(60, 105);
      drawBuilding(mid, bx, WORLD_HEIGHT * 0.65, bw, Phaser.Math.Between(80, 210), 0x131524);
      bx += bw + Phaser.Math.Between(10, 28);
    }
    // House wainscoting & tall windows
    mid.fillStyle(0x211810, 1);
    mid.fillRect(HOUSE_START, WORLD_HEIGHT * 0.62, CITY_START - HOUSE_START, WORLD_HEIGHT * 0.38);
    for (let wx = HOUSE_START + 320; wx < CITY_START - 120; wx += 560) {
      mid.fillStyle(0xcfa358, 0.2);
      mid.fillRect(wx, 128, 94, 210);
    }
    // City repeating concrete blocks
    for (let cx = CITY_START; cx < WORLD_WIDTH; cx += 320) {
      mid.fillStyle(0x181c24, 1);
      mid.fillRect(cx + 10, 140, 140, 360);
      mid.fillRect(cx + 170, 190, 120, 310);
    }

    // Continuous Ground / Floor / Pavement
    const ground = this.add.graphics().setDepth(0);
    // Station rails & platform
    ground.fillStyle(0x141622, 1);
    ground.fillRect(0, 445, HOUSE_START, GROUND_Y - 445);
    ground.fillStyle(0x262838, 1);
    ground.fillRect(0, GROUND_Y, HOUSE_START, WORLD_HEIGHT - GROUND_Y);
    // House floorboards
    ground.fillStyle(0x281e14, 1);
    ground.fillRect(HOUSE_START, GROUND_Y, CITY_START - HOUSE_START, WORLD_HEIGHT - GROUND_Y);
    // City wet concrete
    ground.fillStyle(0x1f242c, 1);
    ground.fillRect(CITY_START, GROUND_Y, WORLD_WIDTH - CITY_START, WORLD_HEIGHT - GROUND_Y);
    ground.lineStyle(2, 0x454e5c, 0.8);
    ground.lineBetween(CITY_START, GROUND_Y, WORLD_WIDTH, GROUND_Y);
  }

  _drawCityArchitecture() {
    const g = this.add.graphics().setDepth(-8);
    for (let cx = CITY_START; cx < WORLD_WIDTH; cx += 320) {
      // Concrete overpass pillars (strictly repeating every 320px for seamless loop!)
      g.fillStyle(0x232933, 0.92);
      g.fillRect(cx + 40, 110, 26, GROUND_Y - 110);
      g.fillStyle(0x1a1f28, 0.95);
      g.fillRect(cx, 88, 320, 26);
    }
  }

  _createCityLamp(x, groundY) {
    const post = this.add.graphics().setDepth(3);
    post.fillStyle(0x181c24, 1);
    post.fillRect(x - 3, groundY - 165, 6, 165);
    post.fillRect(x - 16, groundY - 165, 32, 5);
    post.fillStyle(0xf2f7ff, 0.95);
    post.fillRect(x - 10, groundY - 160, 20, 5);

    const glow = this.add.graphics().setDepth(1);
    const draw = (breathWave, breathRatio) => {
      glow.clear();
      const extra = breathWave * 35;
      const a = 0.08 + breathRatio * 0.06;
      glow.fillStyle(0xeaf2ff, a);
      glow.beginPath();
      glow.moveTo(x - 12, groundY - 156);
      glow.lineTo(x + 12, groundY - 156);
      glow.lineTo(x + 95 + extra, groundY);
      glow.lineTo(x - 95 - extra, groundY);
      glow.closePath();
      glow.fill();
    };
    draw(0, 0);
    return { x, glow, setBreath: draw };
  }

  _createCityCrowdPool() {
    // Object pool of 16 silhouettes walking past, never looking at the Traveller
    for (let i = 0; i < 16; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const g = this.add.graphics().setDepth(9);
      const h = Phaser.Math.Between(48, 62);
      g.fillStyle(0x0b0d12, Phaser.Math.FloatBetween(0.7, 0.92));
      g.fillCircle(0, -h + 7, 6.5);
      g.fillRoundedRect(-7, -h + 14, 14, h - 14, 3);
      // Forward-tilted head / shoulders facing travel dir (never looking at player)
      g.fillRect(dir * 2, -h + 4, 4, 4);

      const startX = Phaser.Math.Between(CITY_START + 80, WORLD_WIDTH - 80);
      g.setPosition(startX, GROUND_Y);
      this._crowdPool.push({
        gfx: g,
        dir,
        baseSpeed: Phaser.Math.FloatBetween(65, 115),
      });
    }
  }

  _updateCityCrowd(dt) {
    if (store.state.settings?.reducedMotion) return;
    for (const p of this._crowdPool) {
      p.gfx.x += p.dir * p.baseSpeed * this._crowdSpeedScale * dt;
      if (p.gfx.x > WORLD_WIDTH - 40) p.gfx.x = CITY_START + 40;
      if (p.gfx.x < CITY_START + 40) p.gfx.x = WORLD_WIDTH - 40;
    }
  }

  _drawCityTicketVisual() {
    this._cityTicketGfx.clear();
    if (!store.state.flags?.cityTicketFound) return;
    // Soft glowing spot where the return ticket appeared in the light
    this._cityTicketGfx.fillStyle(0xeaf2ff, 0.25);
    this._cityTicketGfx.fillCircle(7860, GROUND_Y - 12, 22);
  }

  _createDistantTrain() {
    const train = this.add.graphics().setDepth(-15);
    for (let c = 0; c < 4; c++) {
      const cx = c * 148;
      train.fillStyle(0x0f121e, 0.92);
      train.fillRoundedRect(cx, 0, 140, 38, 4);
      for (let w = 0; w < 5; w++) {
        train.fillStyle((c + w) % 3 !== 0 ? 0xd9a75a : 0x252a3b, 0.45);
        train.fillRect(cx + 14 + w * 24, 10, 14, 13);
      }
    }
    train.setPosition(1700, 432);
    return train;
  }

  _createStationFog() {
    if (!this.textures.exists('station_mist_tile')) {
      const tex = this.textures.createCanvas('station_mist_tile', 512, 192);
      const ctx = tex.getContext();
      for (const p of [
        { x: 110, y: 115, r: 110, a: 0.16 },
        { x: 256, y: 98, r: 135, a: 0.2 },
        { x: 405, y: 120, r: 105, a: 0.15 },
      ]) {
        const grad = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.r);
        grad.addColorStop(0, `rgba(148, 166, 196, ${p.a})`);
        grad.addColorStop(1, 'rgba(128, 146, 178, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      }
      tex.refresh();
    }
    for (const cfg of [
      { y: 500, alpha: 0.65, speed: 12, depth: -2 },
      { y: 555, alpha: 0.85, speed: -9, depth: 7 },
    ]) {
      const sprite = this.add.tileSprite(HOUSE_START / 2, cfg.y, HOUSE_START, 192, 'station_mist_tile');
      sprite.setDepth(cfg.depth).setAlpha(cfg.alpha);
      this._fogBands.push({ sprite, speed: cfg.speed });
    }
  }

  _createStationLantern(x, groundY) {
    const post = this.add.graphics().setDepth(3);
    post.fillStyle(0x1b1d2b, 1);
    post.fillRect(x - 3, groundY - 148, 6, 148);
    post.fillRect(x - 3, groundY - 148, 22, 4);
    const lx = x + 15;
    const ly = groundY - 134;
    post.fillStyle(0xf5cf7a, 0.92);
    post.fillRect(lx - 4, ly - 6, 8, 12);

    const glow = this.add.graphics().setDepth(1);
    const setBreath = (bw, br) => {
      glow.clear();
      const a = 0.08 + br * 0.08 + bw * 0.06;
      glow.fillStyle(0xe8b764, a * 0.45);
      glow.fillCircle(lx, ly + 18, 115 + bw * 40);
      glow.fillStyle(0xf5cf7a, a);
      glow.fillCircle(lx, ly + 12, 58 + bw * 20);
    };
    setBreath(0, 0);
    return { x: lx, y: ly, setBreath };
  }

  _drawTunnelGlow() {
    this._tunnelLight.clear();
    if (store.state.memories.includes('station_bench_memory')) {
      this._tunnelLight.fillStyle(0xd69e2e, 0.22);
      this._tunnelLight.fillCircle(STATION_TUNNEL_X, GROUND_Y - 70, 74);
    }
  }

  _syncHouseClock() {
    if (!store.state.flags.houseClockTime) {
      const now = new Date();
      store.state.flags.houseClockTime = {
        hours: now.getHours() % 12 || 12,
        minutes: now.getMinutes(),
      };
      saveGame('clock:sync');
      this._drawHouseClock();
    }
  }

  _drawHouseClock() {
    const g = this._clockGfx;
    g.clear();
    const x = HOUSE_CLOCK_X;
    const y = GROUND_Y;
    const isOpen = store.state.puzzles.includes('house_photos');

    g.fillStyle(0x2c1e14, 1);
    g.fillRect(x - 24, y - 156, 48, 156);
    g.fillStyle(isOpen ? 0x160f0a : 0x22170f, 1);
    g.fillRect(x - 16, y - 92, 32, 82);
    if (isOpen) {
      g.fillStyle(0xd9b05b, 0.95);
      g.fillCircle(x, y - 30, 8);
    }
    const faceY = y - 128;
    g.fillStyle(0xe8dec6, 0.92);
    g.fillCircle(x, faceY, 17);
    const saved = store.state.flags?.houseClockTime;
    const hrs = saved ? saved.hours : 3;
    const mins = saved ? saved.minutes : 15;
    const minAngle = (mins / 60) * Math.PI * 2 - Math.PI / 2;
    const hrAngle = (((hrs % 12) + mins / 60) / 12) * Math.PI * 2 - Math.PI / 2;
    g.lineStyle(2, 0x241a12, 1);
    g.lineBetween(x, faceY, x + Math.cos(hrAngle) * 8, faceY + Math.sin(hrAngle) * 8);
    g.lineStyle(1.4, 0x241a12, 1);
    g.lineBetween(x, faceY, x + Math.cos(minAngle) * 12, faceY + Math.sin(minAngle) * 12);
  }

  _drawHouseDrawing() {
    const g = this._drawingGfx;
    g.clear();
    const x = HOUSE_DRAWING_X;
    const y = GROUND_Y - 102;
    g.fillStyle(0xeadcc2, 0.9);
    g.fillRect(x - 34, y - 42, 68, 62);
    g.lineStyle(2, 0x3b3026, 0.9);
    g.strokeRect(x - 20, y - 10, 40, 26);
    g.strokeRect(x - 6, y + 2, 12, 14);
  }

  _drawHouseLanternPos() {
    const g = this._lanternSpotGfx;
    g.clear();
    const lx = HOUSE_LANTERN_X + [-22, -8, 6, 20][this._lanternPos];
    const ly = GROUND_Y - 46;
    g.fillStyle(0x3a2b1c, 1);
    g.fillRect(lx - 6, ly - 10, 12, 16);
    g.fillStyle(0xf6d37b, 0.95);
    g.fillRect(lx - 4, ly - 7, 8, 10);
  }

  _drawHouseShadow() {
    const g = this._shadowGfx;
    g.clear();
    const blockX = HOUSE_DRAWING_X + 58;
    const blockY = GROUND_Y - 62;
    g.fillStyle(0x2a1f16, 1);
    g.fillTriangle(blockX - 10, blockY, blockX + 10, blockY, blockX, blockY - 16);
    const peakX = [HOUSE_DRAWING_X - 75, HOUSE_DRAWING_X - 35, HOUSE_DRAWING_X, HOUSE_DRAWING_X + 42][this._lanternPos];
    const baseY = GROUND_Y - 112;
    g.fillStyle(0x16100a, this._lanternPos === 2 ? 0.58 : 0.36);
    g.fillTriangle(peakX - 24, baseY, peakX + 24, baseY, peakX, baseY - 24);
  }

  _drawHouseGoldShafts() {
    const g = this._sunbeams;
    g.clear();
    const extra = this._beamGlow * 0.06;
    for (const s of [
      { topX: 4460, botX: 4600, wTop: 90, wBot: 210, alpha: 0.09 + extra },
      { topX: 4820, botX: 4960, wTop: 110, wBot: 260, alpha: 0.12 + extra },
      { topX: 5600, botX: 5760, wTop: 95, wBot: 220, alpha: 0.09 + extra },
    ]) {
      g.fillStyle(0xf5cf76, s.alpha);
      g.beginPath();
      g.moveTo(s.topX, 80);
      g.lineTo(s.topX + s.wTop, 80);
      g.lineTo(s.botX + s.wBot, GROUND_Y);
      g.lineTo(s.botX, GROUND_Y);
      g.closePath();
      g.fill();
    }
  }

  _createHouseGrain() {
    if (!this.textures.exists('house_grain')) {
      const tex = this.textures.createCanvas('house_grain', 128, 128);
      const ctx = tex.getContext();
      const img = ctx.createImageData(128, 128);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = (Math.random() * 255) | 0;
        img.data[i] = v;
        img.data[i + 1] = v - 10;
        img.data[i + 2] = v - 25;
        img.data[i + 3] = 14;
      }
      ctx.putImageData(img, 0, 0);
      tex.refresh();
    }
    return this.add.tileSprite(640, 360, 1280, 720, 'house_grain').setScrollFactor(0).setDepth(20).setAlpha(0);
  }

  _updateBenchGuideLight(dt) {
    if (store.state.settings?.reducedMotion) return;
    this._lanternGuideTimer += dt;
    if (this._lanternGuideTimer >= 1.35 && Math.abs(this.traveller.x - STATION_BENCH_X) > 140) {
      this._lanternGuideTimer = 0;
      const dir = Math.sign(STATION_BENCH_X - this.traveller.x);
      const sx = this.traveller.x + dir * 36;
      const sy = GROUND_Y - Phaser.Math.Between(70, 145);
      const mote = this.add.graphics().setDepth(13).setPosition(sx, sy).setAlpha(0);
      mote.fillStyle(0xf5cf7a, 0.35);
      mote.fillCircle(0, 0, 10);
      this.tweens.add({
        targets: mote,
        x: sx + dir * 165,
        alpha: 0.9,
        duration: 1200,
        yoyo: true,
        onComplete: () => mote.destroy(),
      });
    }
  }

  _updateAtmosphere(dt, time) {
    for (const band of this._fogBands) {
      band.sprite.tilePositionX += band.speed * dt;
    }
    if (this._distantTrain) {
      this._distantTrain.x += 12 * dt;
      if (this._distantTrain.x > HOUSE_START - 120) this._distantTrain.x = -650;
      this._distantTrain.y = 432 + Math.sin(time * 0.004) * 0.6;
    }
    for (const m of this._dustMotes) {
      m.x += m._dx * dt;
      m.y += m._dy * dt;
      if (m.y < 90) m.y = GROUND_Y - 15;
      if (m.y > GROUND_Y) m.y = 90;
    }
  }
}
