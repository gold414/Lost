/**
 * HouseScene.js — Area 2: The House.
 *
 * - Dusty gold light shafts, procedural film grain, floating golden motes
 * - Memory objects + empathy choice (armchair with folded sweater)
 * - Unfinished home drawing + optional shadow lantern puzzle (never blocks progress)
 * - Mantelpiece Photo Puzzle (4 photos ordered by candles 3,4,5,6 & rising height marks)
 * - Stopped clock synced once to player's local Date() and kept frozen
 * - StillnessSystem spot in the sunbeam
 */
import Phaser from 'phaser';
import Traveller from '../entities/Traveller';
import Interactable from '../entities/Interactable';
import { createControls } from '../systems/controls';
import { createParallax } from '../systems/parallax';
import StillnessSystem from '../systems/StillnessSystem';
import { drawGradientRect } from '../utils/draw';
import { houseDialogue, houseStillnessSpot } from '../../content/dialogue';
import { getAreaById } from '../../content/areas';
import { saveGame } from '../../save';
import bus from '../../bus';
import store from '../../store';

const WORLD_WIDTH = 2600;
const WORLD_HEIGHT = 720;
const GROUND_Y = 580;
const CLOCK_X = 2080;
const DRAWING_X = 1200;
const LANTERN_X = 1340;
const SHADOW_CORRECT_POS = 2;

export default class HouseScene extends Phaser.Scene {
  constructor() {
    super({ key: 'HouseScene' });
  }

  create() {
    this._transitioning = false;
    this._lanternPos = store.state.flags?.houseLanternPos ?? 0;
    this._clockSyncedThisVisit = false;
    this._dustMotes = [];

    bus.emit('scene:active', { sceneKey: 'HouseScene', area: 'house' });
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // --- 3 Parallax layers (warm interior walls, bookshelves/frames, ceiling beams) ---
    this.parallax = createParallax(this, {
      far: (g, w, h) => this._drawFarLayer(g, w, h),
      mid: (g, w, h) => this._drawMidLayer(g, w, h),
      near: (g, w, h) => this._drawNearLayer(g, w, h),
    }, WORLD_WIDTH);

    // --- Floorboards ---
    const floor = this.add.graphics();
    floor.setDepth(0);
    floor.fillStyle(0x281e14, 1);
    floor.fillRect(0, GROUND_Y, WORLD_WIDTH, WORLD_HEIGHT - GROUND_Y);
    floor.lineStyle(2, 0x4d3a24, 1);
    floor.lineBetween(0, GROUND_Y, WORLD_WIDTH, GROUND_Y);
    floor.lineStyle(1, 0x1c140c, 0.65);
    for (let x = 0; x < WORLD_WIDTH; x += 90) {
      floor.lineBetween(x, GROUND_Y, x, WORLD_HEIGHT);
    }

    // --- Dusty gold light shafts ---
    this._sunbeams = this.add.graphics();
    this._sunbeams.setDepth(2);
    this._drawGoldLightShafts();

    // --- Subtle procedural film grain overlay ---
    this._grainOverlay = this._createGrainOverlay();

    // --- Unfinished Home Drawing + Shadow layer ---
    this._drawingGfx = this.add.graphics();
    this._drawingGfx.setDepth(3);
    this._shadowGfx = this.add.graphics();
    this._shadowGfx.setDepth(4);
    this._drawHomeDrawing();
    this._drawShadowCast();

    // --- Clock visual (hands frozen at synced local time) ---
    this._clockGfx = this.add.graphics();
    this._clockGfx.setDepth(4);
    this._drawClockVisual();

    // --- Traveller ---
    const savedArea = store.state.area;
    const startX = savedArea === 'house' && typeof store.state.position?.x === 'number'
      ? Phaser.Math.Clamp(store.state.position.x, 60, WORLD_WIDTH - 60)
      : 280;
    this.traveller = new Traveller(this, startX, GROUND_Y);
    this.controls = createControls(this);

    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.cameras.main.startFollow(this.traveller.rt, true, 0.08, 0.08);
    this.cameras.main.setDeadzone(100, 50);

    // --- Interactables ---
    this.interactables = [];

    // 1. Return door to Station
    const goStation = () => {
      if (this._transitioning) return;
      this._transitioning = true;
      this.cameras.main.fadeOut(500, 10, 10, 15);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        store.state.position = { x: 3480, y: GROUND_Y };
        this.scene.start('StationScene');
      });
    };

    this.interactables.push(new Interactable(this, 150, GROUND_Y - 10, {
      label: 'Station Door',
      glowColor: 0x7c8ea8,
      promptText: '[E] / [W] Station',
      draw: (g) => {
        g.fillStyle(0x211b17, 1);
        g.fillRect(-26, -120, 52, 120);
        g.lineStyle(2, 0x4b3f35, 1);
        g.strokeRect(-26, -120, 52, 120);
        g.fillStyle(0xc59a55, 0.8);
        g.fillCircle(16, -58, 3);
      },
      onInteract: goStation,
      onUp: goStation,
    }));

    // 2. Worn Armchair (Empathy choice)
    this.interactables.push(new Interactable(this, 760, GROUND_Y - 10, {
      label: 'Armchair',
      glowColor: 0xe3b868,
      draw: (g) => {
        // Chair silhouette
        g.fillStyle(0x472f22, 1);
        g.fillRoundedRect(-28, -50, 56, 42, 8);
        g.fillStyle(0x362218, 1);
        g.fillRoundedRect(-32, -24, 14, 24, 4);
        g.fillRoundedRect(18, -24, 14, 24, 4);
        // Folded wool sweater over arm
        g.fillStyle(0x8c5646, 0.92);
        g.fillRoundedRect(16, -29, 18, 9, 3);
      },
      onInteract: () => {
        bus.emit('dialogue:show', houseDialogue.armchairEmpathy);
      },
    }));

    // 3. Unfinished Home Drawing
    this.interactables.push(new Interactable(this, DRAWING_X, GROUND_Y - 10, {
      label: 'Home Drawing',
      glowColor: 0xecc94b,
      draw: () => {}, // Drawn directly on wall above
      onInteract: () => {
        const solved = this._lanternPos === SHADOW_CORRECT_POS;
        bus.emit('dialogue:show', solved
          ? houseDialogue.drawingCompletedByShadow
          : houseDialogue.drawingUnfinished);
      },
    }));

    // 4. Optional Shadow Lantern (cycles positions 0..3; pos 2 completes the drawing roof)
    this._lanternSpotGfx = this.add.graphics();
    this._lanternSpotGfx.setDepth(5);
    this._drawLanternPosition();

    this.interactables.push(new Interactable(this, LANTERN_X, GROUND_Y - 10, {
      label: 'Table Lantern',
      glowColor: 0xf5cf7a,
      promptText: '[E] Shift Lantern',
      draw: (g) => {
        // Side table
        g.fillStyle(0x36281c, 1);
        g.fillRect(-18, -32, 36, 5);
        g.fillRect(-14, -27, 4, 27);
        g.fillRect(10, -27, 4, 27);
      },
      onInteract: () => {
        this._lanternPos = (this._lanternPos + 1) % 4;
        store.state.flags.houseLanternPos = this._lanternPos;
        this._drawLanternPosition();
        this._drawShadowCast();

        if (this._lanternPos === SHADOW_CORRECT_POS) {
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

    // 5. Mantelpiece Photo Frames (opens Photo Puzzle)
    this.interactables.push(new Interactable(this, 1840, GROUND_Y - 10, {
      label: 'Mantelpiece Photos',
      glowColor: 0xf2c86b,
      promptText: '[E] Photos',
      draw: (g) => {
        // Shelf
        g.fillStyle(0x3f2d1e, 1);
        g.fillRect(-48, -72, 96, 7);
        // 4 small frame silhouettes
        for (let i = 0; i < 4; i++) {
          g.fillStyle(0x241a12, 1);
          g.fillRect(-40 + i * 22, -96, 16, 22);
          g.fillStyle(0xd9be8c, 0.55);
          g.fillRect(-38 + i * 22, -94, 12, 18);
        }
      },
      onInteract: () => {
        bus.emit('puzzle:photo-open');
      },
    }));

    // 6. Stopped Clock (syncs on first reach, opens on Photo Puzzle solve)
    this.interactables.push(new Interactable(this, CLOCK_X, GROUND_Y - 10, {
      label: 'Stopped Clock',
      glowColor: 0xe6be6a,
      draw: () => {}, // Drawn by _drawClockVisual
      onInteract: () => {
        this._syncClockIfNeeded();
        const { hours, minutes } = store.state.flags.houseClockTime;
        const timeStr = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
        const solved = store.state.puzzles.includes('house_photos');
        bus.emit('dialogue:show', solved
          ? houseDialogue.clockSolved(timeStr)
          : houseDialogue.clockLocked(timeStr));
      },
    }));

    // 7. Doorway to School (unlocks when Photo Puzzle is solved)
    const enterSchool = () => {
      if (this._transitioning) return;
      if (!store.state.puzzles.includes('house_photos')) {
        bus.emit('dialogue:show', houseDialogue.doorwayLocked);
        return;
      }
      this._transitioning = true;
      this.cameras.main.fadeOut(500, 10, 10, 15);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        store.state.position = { x: 400, y: GROUND_Y };
        this.scene.start('SchoolScene');
      });
    };

    this.interactables.push(new Interactable(this, 2420, GROUND_Y - 10, {
      label: 'Hallway Door',
      glowColor: 0x8fbc8f,
      promptText: '[E] / [W] School',
      draw: (g) => {
        g.fillStyle(0x231b15, 1);
        g.fillRect(-28, -124, 56, 124);
        g.lineStyle(2, 0x523f2c, 1);
        g.strokeRect(-28, -124, 56, 124);
        g.fillStyle(0x8fbc8f, 0.14);
        g.fillRect(-22, -116, 44, 114);
      },
      onInteract: () => {
        const solved = store.state.puzzles.includes('house_photos');
        bus.emit('dialogue:show', solved ? houseDialogue.doorwayOpen : houseDialogue.doorwayLocked);
      },
      onUp: enterSchool,
    }));

    // --- StillnessSystem in the dusty gold beam ---
    this._beamGlow = 0;
    this.stillness = new StillnessSystem(this, {
      traveller: this.traveller,
      controls: this.controls,
      spots: [
        {
          ...houseStillnessSpot,
          x: 1020,
          radius: 150,
          strength: 1.15,
          memoryX: 1020,
          memoryY: GROUND_Y - 82,
          required: false,
        },
      ],
      onLanternBreath: (breathWave) => {
        this._beamGlow = breathWave;
        this._drawGoldLightShafts();
      },
    });

    // --- Floating golden dust motes ---
    for (let i = 0; i < 42; i++) {
      const m = this.add.graphics();
      m.fillStyle(0xf6d88c, Phaser.Math.FloatBetween(0.12, 0.34));
      m.fillCircle(0, 0, Phaser.Math.FloatBetween(1, 2.5));
      m.setDepth(12);
      m.x = Phaser.Math.Between(80, WORLD_WIDTH - 80);
      m.y = Phaser.Math.Between(140, GROUND_Y - 15);
      m._dx = Phaser.Math.FloatBetween(-6, 6);
      m._dy = Phaser.Math.FloatBetween(-4, 2);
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
        this._drawClockVisual();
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
      this._transitioning = true;
      const meta = getAreaById(areaId);
      store.state.position = { x: 400, y: GROUND_Y };
      this.scene.start(meta.sceneKey);
    };

    bus.on('ui:focus', this._onUiFocus);
    bus.on('puzzle:solved', this._onPuzzleSolved);
    bus.on('game:restart', this._onRestart);
    bus.on('debug:jump-area', this._onDebugJump);

    this.events.once('shutdown', () => {
      bus.off('ui:focus', this._onUiFocus);
      bus.off('puzzle:solved', this._onPuzzleSolved);
      bus.off('game:restart', this._onRestart);
      bus.off('debug:jump-area', this._onDebugJump);
      this.stillness?.destroy();
      if (this.physics?.world) this.physics.world.resume();
      if (this.tweens) this.tweens.resumeAll();
      if (this.time) this.time.paused = false;
    });

    bus.emit('area:entered', { area: 'house', x: this.traveller.x, y: GROUND_Y });
    this.cameras.main.fadeIn(700, 10, 10, 15);
  }

  update(time, delta) {
    if (this.controls.isBlocked || this._transitioning || document.hidden) {
      this.traveller.halt();
      return;
    }

    const dt = delta / 1000;
    this.traveller.update(dt, this.controls);
    store.state.position.x = Math.round(this.traveller.x);
    store.state.position.y = GROUND_Y;

    // Warm rim highlight on traveller inside gold shafts
    const nearLight = Math.abs(this.traveller.x - 1020) < 220 || Math.abs(this.traveller.x - LANTERN_X) < 160;
    this.traveller.warmthGlow = nearLight ? 0.85 : 0.35;

    // Clock sync on first reaching the clock
    if (!this._clockSyncedThisVisit && Math.abs(this.traveller.x - CLOCK_X) < 140) {
      this._clockSyncedThisVisit = true;
      this._syncClockIfNeeded();
    }

    this.stillness.update(dt);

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

    if (!store.state.settings?.reducedMotion) {
      for (const m of this._dustMotes) {
        m.x += m._dx * dt;
        m.y += m._dy * dt;
        if (m.y < 110) m.y = GROUND_Y - 15;
        if (m.y > GROUND_Y) m.y = 110;
      }
    }
  }

  _syncClockIfNeeded() {
    if (!store.state.flags.houseClockTime) {
      const now = new Date();
      store.state.flags.houseClockTime = {
        hours: now.getHours() % 12 || 12,
        minutes: now.getMinutes(),
      };
      saveGame('clock:sync');
      this._drawClockVisual();
    }
  }

  _drawClockVisual() {
    const g = this._clockGfx;
    g.clear();

    const x = CLOCK_X;
    const y = GROUND_Y;
    const isOpen = store.state.puzzles.includes('house_photos');

    // Tall wooden grandfather clock case
    g.fillStyle(0x2c1e14, 1);
    g.fillRect(x - 24, y - 156, 48, 156);
    g.lineStyle(2, 0x4f3825, 1);
    g.strokeRect(x - 24, y - 156, 48, 156);

    // Lower pendulum compartment (open if photo puzzle solved)
    g.fillStyle(isOpen ? 0x160f0a : 0x22170f, 1);
    g.fillRect(x - 16, y - 92, 32, 82);
    if (isOpen) {
      // Brass pendulum + warm hint where family photo sat
      g.lineStyle(2, 0xc79c4e, 0.9);
      g.lineBetween(x, y - 88, x, y - 34);
      g.fillStyle(0xd9b05b, 0.95);
      g.fillCircle(x, y - 30, 8);
    }

    // Clock face
    const faceY = y - 128;
    g.fillStyle(0xe8dec6, 0.92);
    g.fillCircle(x, faceY, 17);
    g.lineStyle(2, 0xb88b42, 1);
    g.strokeCircle(x, faceY, 17);

    // Frozen hands synced to saved Date()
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

  _drawHomeDrawing() {
    const g = this._drawingGfx;
    g.clear();
    const x = DRAWING_X;
    const y = GROUND_Y - 102;

    // Pinned cream paper on wall
    g.fillStyle(0xeadcc2, 0.9);
    g.fillRect(x - 34, y - 42, 68, 62);
    g.lineStyle(1, 0x998468, 0.8);
    g.strokeRect(x - 34, y - 42, 68, 62);

    // Charcoal house walls (missing roof!)
    g.lineStyle(2, 0x3b3026, 0.9);
    g.strokeRect(x - 20, y - 10, 40, 26);
    // Crooked door
    g.strokeRect(x - 6, y + 2, 12, 14);
    // Tiny windows
    g.strokeRect(x - 16, y - 5, 7, 7);
    g.strokeRect(x + 9, y - 5, 7, 7);
  }

  _drawLanternPosition() {
    const g = this._lanternSpotGfx;
    g.clear();
    const offsets = [-22, -8, 6, 20];
    const lx = LANTERN_X + offsets[this._lanternPos];
    const ly = GROUND_Y - 46;

    // Brass lantern body
    g.fillStyle(0x3a2b1c, 1);
    g.fillRect(lx - 6, ly - 10, 12, 16);
    g.fillStyle(0xf6d37b, 0.95);
    g.fillRect(lx - 4, ly - 7, 8, 10);
    g.fillStyle(0xf6d37b, 0.16);
    g.fillCircle(lx, ly - 2, 34);
  }

  _drawShadowCast() {
    const g = this._shadowGfx;
    g.clear();

    // Small wooden prism block sitting on a shelf between lantern and drawing
    const blockX = DRAWING_X + 58;
    const blockY = GROUND_Y - 62;
    g.fillStyle(0x2a1f16, 1);
    g.fillTriangle(blockX - 10, blockY, blockX + 10, blockY, blockX, blockY - 16);

    // Cast triangular shadow onto the wall based on lantern position (pos 2 aligns on drawing!)
    const targetXs = [DRAWING_X - 75, DRAWING_X - 35, DRAWING_X, DRAWING_X + 42];
    const peakX = targetXs[this._lanternPos];
    const baseY = GROUND_Y - 112; // top of drawn walls

    g.fillStyle(0x16100a, this._lanternPos === SHADOW_CORRECT_POS ? 0.58 : 0.36);
    g.fillTriangle(peakX - 24, baseY, peakX + 24, baseY, peakX, baseY - 24);
  }

  _drawGoldLightShafts() {
    const g = this._sunbeams;
    g.clear();
    const extra = this._beamGlow * 0.06;

    const shafts = [
      { topX: 620, botX: 760, wTop: 90, wBot: 210, alpha: 0.09 + extra },
      { topX: 980, botX: 1120, wTop: 110, wBot: 260, alpha: 0.12 + extra },
      { topX: 1760, botX: 1920, wTop: 95, wBot: 220, alpha: 0.09 + extra },
    ];
    for (const s of shafts) {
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

  _createGrainOverlay() {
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
    const grain = this.add.tileSprite(640, 360, 1280, 720, 'house_grain');
    grain.setScrollFactor(0);
    grain.setDepth(20);
    return grain;
  }

  // ---- Parallax layers ----

  _drawFarLayer(g, w, h) {
    drawGradientRect(g, 0, 0, w, h, 0x17110b, 0x2e2214, 40);
  }

  _drawMidLayer(g, w, h) {
    // Tall dusty windows letting in gold light + wainscoting
    g.fillStyle(0x211810, 1);
    g.fillRect(0, h * 0.62, w, h * 0.38);
    for (let x = 320; x < w; x += 560) {
      g.fillStyle(0x3a2b19, 0.7);
      g.fillRect(x, 120, 110, 240);
      g.fillStyle(0xcfa358, 0.22);
      g.fillRect(x + 8, 128, 44, 108);
      g.fillRect(x + 58, 128, 44, 108);
      g.fillRect(x + 8, 242, 44, 108);
      g.fillRect(x + 58, 242, 44, 108);
    }
  }

  _drawNearLayer(g, w, h) {
    // Ceiling timber beams
    g.fillStyle(0x140e09, 0.9);
    g.fillRect(0, 0, w, 82);
    for (let x = 140; x < w; x += 380) {
      g.fillRect(x, 82, 18, h * 0.7);
    }
  }
}
