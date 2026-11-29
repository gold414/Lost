/**
 * StationScene.js — Full Station built from the spec:
 *  - Fog (multi-layer drifting mist across platform and rails)
 *  - Lanterns (warm post & hanging lanterns that breathe during Stillness;
 *              after 40s without the bench memory, lantern light drifts toward the bench)
 *  - Distant train (silhouette across the far tracks with dim glowing windows)
 *  - Ticket machine (Clue #1 option)
 *  - Unsigned letter (hints at resting still on the bench)
 *  - Bench (W/Up sit, S/Down stand; strengthens StillnessSystem to form required bench memory)
 *  - Paper boat (resting in a puddle; optional Stillness discovery)
 *  - Tunnel exit (requires bench memory to enter Market)
 *
 * Zero HUD: uses light, sound, and posture, plus small [E]/[W] prompts near objects.
 */
import Phaser from 'phaser';
import Traveller from '../entities/Traveller';
import Interactable from '../entities/Interactable';
import { createControls } from '../systems/controls';
import { createParallax } from '../systems/parallax';
import StillnessSystem from '../systems/StillnessSystem';
import { drawGradientRect, drawBuilding, drawStar } from '../utils/draw';
import { stationDialogue, stationStillnessSpots } from '../../content/dialogue';
import { getAreaById } from '../../content/areas';
import bus from '../../bus';
import store from '../../store';

const WORLD_WIDTH = 3840;
const WORLD_HEIGHT = 720;
const GROUND_Y = 580;
const BENCH_X = 1280;
const SEARCH_HINT_SECONDS = 40;

export default class StationScene extends Phaser.Scene {
  constructor() {
    super({ key: 'StationScene' });
  }

  create() {
    this._transitioning = false;
    this._searchTime = 0;
    this._lanternGuideTimer = 0;
    this._guideMotes = [];
    this._fogBands = [];
    this._lanterns = [];

    bus.emit('scene:active', { sceneKey: 'StationScene', area: 'station' });

    // --- World bounds ---
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // --- 3 Parallax layers (sky, distant city + distant train, canopy) ---
    this.parallax = createParallax(this, {
      far: (g, w, h) => this._drawFarLayer(g, w, h),
      mid: (g, w, h) => this._drawMidLayer(g, w, h),
      near: (g, w, h) => this._drawNearLayer(g, w, h),
    }, WORLD_WIDTH);

    // --- Distant train across the outer rails (animated subtly in midground) ---
    this._distantTrain = this._createDistantTrain();

    // --- Ground / platform & rails ---
    this._drawPlatformAndTracks();

    // --- Atmospheric fog layers ---
    this._createFogLayers();

    // --- Warm Station Lanterns (breathe during Stillness) ---
    const lanternPositions = [420, 740, BENCH_X, 1980, 2550, 3260];
    for (const lx of lanternPositions) {
      this._lanterns.push(this._createLantern(lx, GROUND_Y));
    }

    // --- Traveller ---
    const savedArea = store.state.area;
    const startX = savedArea === 'station' && typeof store.state.position?.x === 'number'
      ? Phaser.Math.Clamp(store.state.position.x, 40, WORLD_WIDTH - 40)
      : 320;
    this.traveller = new Traveller(this, startX, GROUND_Y);

    // --- Controls ---
    this.controls = createControls(this);

    // --- Camera ---
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.cameras.main.startFollow(this.traveller.rt, true, 0.08, 0.08);
    this.cameras.main.setDeadzone(100, 50);

    // --- Interactive objects ---
    this.interactables = [];

    // 1. Broken Ticket Machine
    this.interactables.push(new Interactable(this, 480, GROUND_Y - 10, {
      label: 'Ticket Machine',
      glowColor: 0x6688cc,
      draw: (g) => {
        g.fillStyle(0x23263d, 1);
        g.fillRect(-15, -60, 30, 60);
        g.fillStyle(0x163142, 0.85);
        g.fillRect(-10, -50, 20, 15);
        g.fillStyle(0x0a0a1a, 1);
        g.fillRect(-8, -25, 16, 3);
        g.lineStyle(2, 0x523134, 0.65);
        g.lineBetween(-5, -45, 5, -30);
      },
      onInteract: () => {
        const hasTicket = store.state.clues.includes(1);
        bus.emit('dialogue:show', hasTicket
          ? stationDialogue.ticketMachineDone
          : stationDialogue.ticketMachine);
      },
    }));

    // 2. Unsigned Letter (on weathered crate, hints at bench stillness)
    this.interactables.push(new Interactable(this, 760, GROUND_Y - 10, {
      label: 'Unsigned Letter',
      glowColor: 0xd9b87c,
      draw: (g) => {
        // Crate
        g.fillStyle(0x362b22, 1);
        g.fillRect(-18, -26, 36, 26);
        g.lineStyle(1.5, 0x4b3c2f, 1);
        g.strokeRect(-18, -26, 36, 26);
        // Cream letter & pebble paperweight
        g.fillStyle(0xe8dec8, 0.92);
        g.fillRect(-10, -30, 18, 5);
        g.fillStyle(0x6c727d, 1);
        g.fillCircle(2, -31, 3);
      },
      onInteract: () => {
        bus.emit('dialogue:show', stationDialogue.unsignedLetter);
      },
    }));

    // 3. Station Bench (W/Up sits, S/Down stands, strengthens Stillness)
    this.interactables.push(new Interactable(this, BENCH_X, GROUND_Y - 10, {
      label: 'Bench',
      glowColor: 0xe3b868,
      promptText: '[E] / [W] Sit',
      draw: (g) => {
        // Seat slats
        g.fillStyle(0x473828, 1);
        g.fillRect(-30, -14, 60, 6);
        // Iron legs
        g.fillStyle(0x1f212b, 1);
        g.fillRect(-26, -8, 4, 18);
        g.fillRect(22, -8, 4, 18);
        // Back rest
        g.fillStyle(0x3d3022, 1);
        g.fillRect(-30, -30, 60, 5);
        g.fillStyle(0x1f212b, 1);
        g.fillRect(-26, -30, 4, 22);
        g.fillRect(22, -30, 4, 22);
      },
      onInteract: () => {
        bus.emit('dialogue:show', stationDialogue.bench);
      },
      onUp: () => {
        if (!this.traveller.isSeated) {
          this.traveller.isSeated = true;
          this.traveller.x = BENCH_X;
          this.traveller.halt();
        }
      },
      onDown: () => {
        if (this.traveller.isSeated) {
          this.traveller.isSeated = false;
        }
      },
    }));

    // 4. Paper Boat in Rainwater Puddle (optional Stillness spot)
    this.interactables.push(new Interactable(this, 1980, GROUND_Y - 4, {
      label: 'Paper Boat',
      glowColor: 0x8cc2d9,
      draw: (g) => {
        // Shallow puddle reflecting sky
        g.fillStyle(0x1f364a, 0.72);
        g.fillEllipse(0, 2, 74, 12);
        g.lineStyle(1, 0x5c89a6, 0.35);
        g.strokeEllipse(0, 2, 74, 12);
        // Folded white paper boat silhouette
        g.fillStyle(0xebe7dc, 0.94);
        g.beginPath();
        g.moveTo(-12, 0);
        g.lineTo(12, 0);
        g.lineTo(7, 5);
        g.lineTo(-7, 5);
        g.closePath();
        g.fill();
        g.fillStyle(0xd8d2c5, 0.96);
        g.fillTriangle(-4, 0, 4, 0, 0, -9);
      },
      onInteract: () => {
        bus.emit('dialogue:show', stationDialogue.paperBoat);
      },
    }));

    // 5. Tunnel Exit (needs bench memory)
    this._tunnelLight = this.add.graphics();
    this._tunnelLight.setDepth(2);
    this._drawTunnelExitGlow();

    const tryEnterTunnel = () => {
      if (this._transitioning) return;
      const hasBenchMemory = Array.isArray(store.state.memories)
        && store.state.memories.includes('station_bench_memory');

      if (!hasBenchMemory) {
        bus.emit('dialogue:show', stationDialogue.tunnelLocked);
        return;
      }

      this._transitioning = true;
      this.cameras.main.fadeOut(600, 10, 10, 15);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        store.state.position = { x: 200, y: GROUND_Y };
        this.scene.start('HouseScene');
      });
    };

    this.interactables.push(new Interactable(this, 3580, GROUND_Y - 10, {
      label: 'Tunnel Exit',
      glowColor: 0xd69e2e,
      promptText: '[E] / [W] Tunnel',
      draw: (g) => {
        // Brick tunnel facade
        g.fillStyle(0x1a1c29, 1);
        g.fillRect(-52, -145, 104, 145);
        g.lineStyle(2, 0x2f344a, 0.9);
        g.strokeRect(-52, -145, 104, 145);
        // Dark tunnel arch opening
        g.fillStyle(0x06070c, 1);
        g.fillRoundedRect(-32, -116, 64, 116, { tl: 32, tr: 32, bl: 0, br: 0 });
      },
      onInteract: () => {
        const hasBenchMemory = Array.isArray(store.state.memories)
          && store.state.memories.includes('station_bench_memory');
        bus.emit('dialogue:show', hasBenchMemory
          ? stationDialogue.tunnelOpen
          : stationDialogue.tunnelLocked);
      },
      onUp: tryEnterTunnel,
    }));

    // --- Reusable StillnessSystem ---
    this.stillness = new StillnessSystem(this, {
      traveller: this.traveller,
      controls: this.controls,
      spots: [
        {
          ...stationStillnessSpots.bench,
          x: BENCH_X,
          radius: 150,
          strength: 1.55, // Bench strengthens the effect
          memoryX: BENCH_X + 18,
          memoryY: GROUND_Y - 84,
          required: true,
        },
        {
          ...stationStillnessSpots.boat,
          x: 1980,
          radius: 130,
          strength: 1.0,
          memoryX: 1980,
          memoryY: GROUND_Y - 38,
          required: false,
        },
        {
          ...stationStillnessSpots.train,
          x: 2550,
          radius: 140,
          strength: 1.0,
          memoryX: 2550,
          memoryY: GROUND_Y - 76,
          required: false,
        },
      ],
      onLanternBreath: (breathWave, breathRatio) => {
        for (const l of this._lanterns) {
          const dist = Math.abs(l.x - this.traveller.x);
          const localWeight = dist < 340 ? 1 : 0.25;
          l.setBreath(breathWave * localWeight, breathRatio * localWeight);
        }
      },
      onMemoryFormed: (spot) => {
        if (spot.id === 'station_bench_memory') {
          this._drawTunnelExitGlow();
        }
      },
    });

    // --- Dust particles ---
    this._dustParticles = [];
    for (let i = 0; i < 36; i++) {
      const dust = this.add.graphics();
      dust.fillStyle(0xaabbcc, Phaser.Math.FloatBetween(0.05, 0.14));
      dust.fillCircle(0, 0, Phaser.Math.FloatBetween(1, 2.5));
      dust.setDepth(12);
      dust.x = Phaser.Math.Between(0, WORLD_WIDTH);
      dust.y = Phaser.Math.Between(120, GROUND_Y - 20);
      dust._driftX = Phaser.Math.FloatBetween(-8, 8);
      dust._driftY = Phaser.Math.FloatBetween(-3, 3);
      this._dustParticles.push(dust);
    }

    // --- Pause movement & timers while any UI panel is open ---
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

    this._onMemorySync = () => this._drawTunnelExitGlow();

    bus.on('ui:focus', this._onUiFocus);
    bus.on('game:restart', this._onRestart);
    bus.on('debug:jump-area', this._onDebugJump);
    bus.on('memory:found', this._onMemorySync);

    this.events.once('shutdown', () => {
      bus.off('ui:focus', this._onUiFocus);
      bus.off('game:restart', this._onRestart);
      bus.off('debug:jump-area', this._onDebugJump);
      bus.off('memory:found', this._onMemorySync);
      this.stillness?.destroy();
      if (this.physics?.world) this.physics.world.resume();
      if (this.tweens) this.tweens.resumeAll();
      if (this.time) this.time.paused = false;
    });

    // --- Show controls hint on first visit ---
    if (!store.state.flags?.controlsShown) {
      bus.emit('controls:show');
      store.state.flags.controlsShown = true;
    }

    // --- Save on entering area ---
    bus.emit('area:entered', { area: 'station', x: this.traveller.x, y: GROUND_Y });

    // --- Fade in ---
    this.cameras.main.fadeIn(800, 10, 10, 15);
  }

  update(time, delta) {
    // Movement and timers stop while a panel is open
    if (this.controls.isBlocked || this._transitioning || document.hidden) {
      this.traveller.halt();
      return;
    }

    const dt = delta / 1000;

    // Update traveller
    this.traveller.update(dt, this.controls);
    store.state.position.x = Math.round(this.traveller.x);
    store.state.position.y = GROUND_Y;

    // Lantern warmth rim-light on traveller when close to a lantern
    let minLanternDist = Infinity;
    for (const l of this._lanterns) {
      const d = Math.abs(l.x - this.traveller.x);
      if (d < minLanternDist) minLanternDist = d;
    }
    this.traveller.warmthGlow = Phaser.Math.Clamp(1 - minLanternDist / 220, 0, 1);

    // Update reusable StillnessSystem
    this.stillness.update(dt);

    // Update interactables
    for (const obj of this.interactables) {
      obj.update(this.traveller.x);
    }

    // E to interact
    if (this.controls.justInteract()) {
      for (const obj of this.interactables) {
        if (obj.tryInteract()) break;
      }
    }

    // W / Up for benches & tunnel exit
    if (this.controls.justUp()) {
      for (const obj of this.interactables) {
        if (obj.tryUp()) break;
      }
    }

    // S / Down to leave bench
    if (this.controls.justDown()) {
      if (this.traveller.isSeated) {
        this.traveller.isSeated = false;
      }
      for (const obj of this.interactables) {
        if (obj.tryDown()) break;
      }
    }

    // After 40s of searching without bench memory, lantern light drifts toward the bench
    const hasBenchMemory = Array.isArray(store.state.memories)
      && store.state.memories.includes('station_bench_memory');

    if (!hasBenchMemory) {
      this._searchTime += dt;
      if (this._searchTime >= SEARCH_HINT_SECONDS) {
        this._updateBenchGuideLight(dt);
      }
    }

    // Gentle atmosphere motion (paused in reduced motion)
    if (!store.state.settings?.reducedMotion) {
      this._updateAtmosphere(dt, time);
    }
  }

  _updateBenchGuideLight(dt) {
    if (store.state.settings?.reducedMotion) return;
    this._lanternGuideTimer += dt;
    if (this._lanternGuideTimer >= 1.35) {
      this._lanternGuideTimer = 0;
      const distToBench = Math.abs(this.traveller.x - BENCH_X);
      if (distToBench > 140) {
        // Spawn a warm wisp near player/nearest lantern drifting gently toward the bench
        const dir = Math.sign(BENCH_X - this.traveller.x);
        const startX = this.traveller.x + dir * 36;
        const startY = GROUND_Y - Phaser.Math.Between(70, 145);

        const mote = this.add.graphics();
        mote.setDepth(13);
        mote.fillStyle(0xf5cf7a, 0.28);
        mote.fillCircle(0, 0, 12);
        mote.fillStyle(0xffe9b0, 0.85);
        mote.fillCircle(0, 0, 3.2);
        mote.setPosition(startX, startY);
        mote.setAlpha(0);

        this.tweens.add({
          targets: mote,
          x: startX + dir * 165,
          y: startY + Phaser.Math.Between(-12, 16),
          alpha: 0.9,
          duration: 1300,
          ease: 'Sine.easeInOut',
          yoyo: true,
          onComplete: () => mote.destroy(),
        });
      }
    }
  }

  _updateAtmosphere(dt, time) {
    for (const dust of this._dustParticles) {
      dust.x += dust._driftX * dt;
      dust.y += dust._driftY * dt;
      if (dust.x < -10) dust.x = WORLD_WIDTH + 10;
      if (dust.x > WORLD_WIDTH + 10) dust.x = -10;
      if (dust.y < 80) dust.y = GROUND_Y - 20;
      if (dust.y > GROUND_Y) dust.y = 80;
    }

    for (const band of this._fogBands) {
      band.sprite.tilePositionX += band.speed * dt;
    }

    if (this._distantTrain) {
      // Subtle distant rail glide & shimmer
      this._distantTrain.x += 12 * dt;
      if (this._distantTrain.x > WORLD_WIDTH + 400) {
        this._distantTrain.x = -650;
      }
      this._distantTrain.y = 432 + Math.sin(time * 0.004) * 0.6;
    }
  }

  _drawPlatformAndTracks() {
    const ground = this.add.graphics();
    ground.setDepth(0);

    // Distant track bed below platform lip
    ground.fillStyle(0x141622, 1);
    ground.fillRect(0, 445, WORLD_WIDTH, GROUND_Y - 445);

    // Distant rail lines
    ground.lineStyle(1.5, 0x32394f, 0.7);
    ground.lineBetween(0, 466, WORLD_WIDTH, 466);
    ground.lineBetween(0, 474, WORLD_WIDTH, 474);

    // Platform surface
    ground.fillStyle(0x262838, 1);
    ground.fillRect(0, GROUND_Y, WORLD_WIDTH, WORLD_HEIGHT - GROUND_Y);

    // Platform coping stone edge
    ground.fillStyle(0x3a3e54, 1);
    ground.fillRect(0, GROUND_Y - 4, WORLD_WIDTH, 6);

    // Subtle platform stone seams
    ground.lineStyle(1, 0x1d1f2d, 0.55);
    for (let x = 0; x < WORLD_WIDTH; x += 64) {
      ground.lineBetween(x, GROUND_Y + 2, x, WORLD_HEIGHT);
    }
  }

  _createDistantTrain() {
    const train = this.add.graphics();
    train.setDepth(-15);
    train.setScrollFactor(0.5, 1);

    // 4 dimly lit distant train cars silhouetted across the outer tracks
    const carW = 140;
    const carH = 38;
    const gap = 8;
    for (let c = 0; c < 4; c++) {
      const cx = c * (carW + gap);
      train.fillStyle(0x0f121e, 0.92);
      train.fillRoundedRect(cx, 0, carW, carH, 4);
      // Faint roof ridge
      train.fillStyle(0x1a1f32, 0.9);
      train.fillRect(cx + 4, -3, carW - 8, 3);
      // Warm amber distant carriage windows
      for (let w = 0; w < 5; w++) {
        const lit = (c + w) % 3 !== 0;
        train.fillStyle(lit ? 0xd9a75a : 0x252a3b, lit ? 0.45 : 0.35);
        train.fillRect(cx + 14 + w * 24, 10, 14, 13);
      }
    }

    train.setPosition(1700, 432);
    return train;
  }

  _createFogLayers() {
    // Generate a soft feathered mist texture once in code (no blocky ovals)
    if (!this.textures.exists('station_mist_tile')) {
      const tex = this.textures.createCanvas('station_mist_tile', 512, 192);
      const ctx = tex.getContext();
      const puffs = [
        { x: 110, y: 115, r: 110, a: 0.16 },
        { x: 256, y: 98, r: 135, a: 0.2 },
        { x: 405, y: 120, r: 105, a: 0.15 },
        { x: 30, y: 130, r: 80, a: 0.12 },
        { x: 482, y: 130, r: 80, a: 0.12 },
      ];
      for (const p of puffs) {
        const grad = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.r);
        grad.addColorStop(0, `rgba(148, 166, 196, ${p.a})`);
        grad.addColorStop(0.55, `rgba(128, 146, 178, ${p.a * 0.45})`);
        grad.addColorStop(1, 'rgba(128, 146, 178, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      }
      tex.refresh();
    }

    // Subtle ground-hugging haze gradient along platform edge
    const haze = this.add.graphics();
    haze.setDepth(-3);
    for (let i = 0; i < 16; i++) {
      const t = i / 15;
      haze.fillStyle(0x7083a3, t * 0.11);
      haze.fillRect(0, 440 + i * 9, WORLD_WIDTH, 10);
    }

    const configs = [
      { y: 495, alpha: 0.65, speed: 12, depth: -2, scaleY: 0.85 },
      { y: 550, alpha: 0.85, speed: -9, depth: 7, scaleY: 0.95 },
      { y: 605, alpha: 0.9, speed: 18, depth: 11, scaleY: 1.15 },
    ];
    for (const cfg of configs) {
      const sprite = this.add.tileSprite(
        WORLD_WIDTH / 2,
        cfg.y,
        WORLD_WIDTH,
        192,
        'station_mist_tile'
      );
      sprite.setDepth(cfg.depth);
      sprite.setAlpha(cfg.alpha);
      sprite.setScale(1, cfg.scaleY);
      this._fogBands.push({ sprite, speed: cfg.speed });
    }
  }

  _createLantern(x, groundY) {
    // Iron post
    const post = this.add.graphics();
    post.setDepth(3);
    post.fillStyle(0x1b1d2b, 1);
    post.fillRect(x - 3, groundY - 148, 6, 148);
    // Curved bracket
    post.fillRect(x - 3, groundY - 148, 22, 4);
    // Lantern housing
    const lx = x + 15;
    const ly = groundY - 134;
    post.fillStyle(0x282b3e, 1);
    post.fillRect(lx - 7, ly - 10, 14, 20);
    post.fillStyle(0xf5cf7a, 0.92);
    post.fillRect(lx - 4, ly - 6, 8, 12);

    // Breathing radial glow
    const glow = this.add.graphics();
    glow.setDepth(1);

    const drawGlow = (breathWave, breathRatio) => {
      glow.clear();
      const extraR = breathWave * 42;
      const baseAlpha = 0.08 + breathRatio * 0.08 + breathWave * 0.06;
      glow.fillStyle(0xe8b764, baseAlpha * 0.45);
      glow.fillCircle(lx, ly + 18, 115 + extraR);
      glow.fillStyle(0xf5cf7a, baseAlpha);
      glow.fillCircle(lx, ly + 12, 58 + extraR * 0.5);
      glow.fillStyle(0xfff1c4, 0.22 + breathWave * 0.18);
      glow.fillCircle(lx, ly, 16 + breathWave * 6);
    };

    drawGlow(0, 0);

    return {
      x: lx,
      y: ly,
      setBreath: drawGlow,
    };
  }

  _drawTunnelExitGlow() {
    if (!this._tunnelLight) return;
    this._tunnelLight.clear();
    const hasBenchMemory = Array.isArray(store.state.memories)
      && store.state.memories.includes('station_bench_memory');

    if (hasBenchMemory) {
      this._tunnelLight.fillStyle(0xd69e2e, 0.22);
      this._tunnelLight.fillRoundedRect(3580 - 28, GROUND_Y - 122, 56, 112, { tl: 28, tr: 28, bl: 0, br: 0 });
      this._tunnelLight.fillStyle(0xf3cf7a, 0.16);
      this._tunnelLight.fillCircle(3580, GROUND_Y - 70, 74);
    }
  }

  // ---- Parallax drawing functions ----

  _drawFarLayer(g, w, h) {
    drawGradientRect(g, 0, 0, w, h, 0x070815, 0x181c33, 48);
    for (let i = 0; i < 100; i++) {
      drawStar(
        g,
        Phaser.Math.Between(0, w),
        Phaser.Math.Between(0, h * 0.5),
        Phaser.Math.FloatBetween(0.5, 2),
        0xffffff,
        Phaser.Math.FloatBetween(0.1, 0.5)
      );
    }
    g.fillStyle(0x1a2030, 0.3);
    g.fillRect(0, h * 0.55, w, h * 0.45);
  }

  _drawMidLayer(g, w, h) {
    const baseY = h * 0.65;
    const buildingColor = 0x131524;
    const widths = [80, 60, 100, 50, 70, 90, 55, 85, 65, 75, 110, 60, 80, 100, 70, 55, 90, 80];
    let bx = -20;
    for (const bw of widths) {
      const bh = Phaser.Math.Between(80, 220);
      drawBuilding(g, bx, baseY, bw, bh, buildingColor);
      bx += bw + Phaser.Math.Between(5, 25);
      if (bx > w * 1.2) break;
    }
  }

  _drawNearLayer(g, w, h) {
    const roofY = 96;
    const roofH = 22;
    g.fillStyle(0x151728, 0.85);
    g.fillRect(0, roofY, w, roofH);

    g.fillStyle(0x1e2136, 0.9);
    for (let x = 100; x < w; x += 300) {
      g.fillRect(x - 6, roofY + roofH, 12, h * 0.6 - roofY);
    }

    // Dim hanging platform bulbs
    for (let x = 250; x < w; x += 300) {
      g.fillStyle(0x334455, 0.4);
      g.fillRect(x - 2, roofY + roofH, 4, 28);
      g.fillStyle(0xe8c47a, 0.14);
      g.fillCircle(x, roofY + roofH + 34, 14);
    }
  }
}
