/**
 * StillnessSystem.js — Reusable staged stillness system.
 *
 * Stages after no input and no movement:
 *  - 0–2s: ambience softens
 *  - 2–4s: lantern slowly breathes and camera eases in
 *  - 5s:   spatial child whisper plays from one side (with subtitle) and
 *          a hidden memory forms in the light
 *
 * - Movement gently reverses the effect.
 * - Time does not count while a UI panel is open or tab is hidden;
 *   resets on tab return.
 * - Each memory triggers once and is saved via bus ('memory:found' / 'whisper:heard').
 * - Specific spots (like the bench) strengthen the effect; optional spots are supported.
 */
import Phaser from 'phaser';
import store from '../../store';
import bus from '../../bus';
import audioManager from '../../audioManager';

export default class StillnessSystem {
  /**
   * @param {Phaser.Scene} scene
   * @param {object} opts
   * @param {import('../entities/Traveller').default} opts.traveller
   * @param {object} opts.controls
   * @param {Array} opts.spots — stillness spots
   * @param {Function} [opts.onLanternBreath] — (breathAmount, stillnessRatio, nearestSpot) => void
   * @param {Function} [opts.onMemoryFormed] — (spot) => void
   */
  constructor(scene, opts) {
    this.scene = scene;
    this.traveller = opts.traveller;
    this.controls = opts.controls;
    this.spots = opts.spots || [];
    this.onLanternBreath = opts.onLanternBreath || null;
    this.onMemoryFormed = opts.onMemoryFormed || null;

    this.stillnessTime = 0;
    this._breathClock = 0;
    this._triggeredThisStillness = false;
    this._wasTabHidden = false;
    this._activeMemoryVisuals = [];

    this._onVisibilityChange = () => {
      if (document.hidden) {
        this._wasTabHidden = true;
      } else if (this._wasTabHidden) {
        this._wasTabHidden = false;
        // Reset on return from hidden tab
        this.reset();
      }
    };
    document.addEventListener('visibilitychange', this._onVisibilityChange);
  }

  /** Reset stillness progression cleanly. */
  reset() {
    this.stillnessTime = 0;
    this._triggeredThisStillness = false;
    this.traveller.stillnessRatio = 0;
    audioManager.duckAmbience(1, 300);
    if (this.scene?.cameras?.main) {
      this.scene.cameras.main.zoom = 1;
    }
    if (this.onLanternBreath) {
      this.onLanternBreath(0, 0, null);
    }
  }

  /** Call once per frame from scene.update(time, delta). */
  update(dt) {
    // Do not advance time while a UI panel is open or tab is hidden
    if (this.controls.isBlocked || document.hidden) {
      return;
    }

    const activeSpot = this._findActiveSpot();
    const hasInput =
      this.controls.left ||
      this.controls.right ||
      this.controls.up ||
      this.controls.down ||
      this.controls.interact?.isDown;

    const vx = this.traveller.body ? Math.abs(this.traveller.body.velocity.x) : 0;
    const isMoving = !this.traveller.isSeated && vx > 8;

    if (hasInput || isMoving) {
      // Movement gently reverses the stillness effect
      if (this.stillnessTime > 0) {
        this.stillnessTime = Math.max(0, this.stillnessTime - dt * 2.8);
      }
      if (this.stillnessTime < 1.5) {
        this._triggeredThisStillness = false;
      }
    } else {
      const benchBoost = (activeSpot?.strength || 1) * (this.traveller.isSeated ? 1.2 : 1);
      this.stillnessTime = Math.min(5.3, this.stillnessTime + dt * benchBoost);
    }

    const t = this.stillnessTime;
    const reducedMotion = Boolean(store.state.settings?.reducedMotion);

    // Posture ratio (0..1 over 0..4s)
    this.traveller.stillnessRatio = Phaser.Math.Clamp(t / 4, 0, 1);

    // Stage 1 (0–2s): Ambience softens smoothly
    const softenRatio = Phaser.Math.Clamp(t / 2, 0, 1);
    const strengthFactor = activeSpot?.strength ? Math.min(0.55, 0.42 * activeSpot.strength) : 0.42;
    if (!this._triggeredThisStillness) {
      audioManager.duckAmbience(1 - softenRatio * strengthFactor, 220);
    }

    // Stage 2 (2–4s): Lantern slowly breathes + camera eases in
    const breathRatio = Phaser.Math.Clamp((t - 2) / 2, 0, 1);
    this._breathClock += dt;
    const breathWave = reducedMotion
      ? breathRatio * 0.6
      : breathRatio * (0.5 + 0.5 * Math.sin(this._breathClock * 2.4));

    if (this.onLanternBreath) {
      this.onLanternBreath(breathWave, breathRatio, activeSpot);
    }

    if (this.scene?.cameras?.main) {
      const maxZoom = reducedMotion ? 1 : (activeSpot?.strength > 1 ? 1.075 : 1.05);
      const targetZoom = 1 + breathRatio * (maxZoom - 1);
      const cur = this.scene.cameras.main.zoom;
      this.scene.cameras.main.zoom = Phaser.Math.Linear(cur, targetZoom, Math.min(1, dt * 3.5));
    }

    // Stage 3 (at 5s): Spatial child whisper + subtitle + hidden memory forms in the light
    if (t >= 5.0 && !this._triggeredThisStillness && activeSpot) {
      this._triggeredThisStillness = true;
      this._triggerSpotMemory(activeSpot);
    }
  }

  _findActiveSpot() {
    const tx = this.traveller.x;
    let best = null;
    let bestDist = Infinity;
    for (const spot of this.spots) {
      const dist = Math.abs(tx - spot.x);
      if (dist <= (spot.radius || 120) && dist < bestDist) {
        best = spot;
        bestDist = dist;
      }
    }
    return best;
  }

  _triggerSpotMemory(spot) {
    const alreadyFound = Array.isArray(store.state.memories) && store.state.memories.includes(spot.id);
    if (alreadyFound) return;

    // Spatial child whisper + accessible subtitle
    audioManager.playWhisper({
      speaker: spot.speaker || 'Quiet Whisper',
      text: spot.subtitle,
      pan: spot.pan ?? -0.65,
      duration: 4600,
    });

    // Visual hidden memory forming in the light
    this._spawnMemoryOrb(spot);

    // Save once
    if (spot.whisperId) {
      bus.emit('whisper:heard', { id: spot.whisperId });
    }
    bus.emit('memory:found', { id: spot.id });

    if (this.onMemoryFormed) {
      this.onMemoryFormed(spot);
    }
    if (spot.onDiscovered) {
      spot.onDiscovered(spot);
    }
  }

  _spawnMemoryOrb(spot) {
    const mx = spot.memoryX ?? spot.x;
    const my = spot.memoryY ?? 510;
    const reducedMotion = Boolean(store.state.settings?.reducedMotion);

    const orb = this.scene.add.graphics();
    orb.setDepth(14);
    orb.fillStyle(0xf6d88c, 0.25);
    orb.fillCircle(0, 0, 26);
    orb.fillStyle(0xfff1c9, 0.72);
    orb.fillCircle(0, 0, 8);
    orb.fillStyle(0xffffff, 0.95);
    orb.fillCircle(0, 0, 3);
    orb.setPosition(mx, my);
    orb.setAlpha(0);

    this._activeMemoryVisuals.push(orb);

    if (reducedMotion) {
      orb.setAlpha(0.9);
      this.scene.time.delayedCall(3500, () => orb.destroy());
      return;
    }

    this.scene.tweens.add({
      targets: orb,
      alpha: 1,
      y: my - 18,
      duration: 1400,
      ease: 'Sine.easeOut',
      onComplete: () => {
        this.scene.tweens.add({
          targets: orb,
          alpha: 0,
          y: my - 34,
          duration: 1600,
          delay: 1400,
          ease: 'Sine.easeIn',
          onComplete: () => orb.destroy(),
        });
      },
    });
  }

  destroy() {
    document.removeEventListener('visibilitychange', this._onVisibilityChange);
    audioManager.duckAmbience(1, 200);
    if (this.scene?.cameras?.main) {
      this.scene.cameras.main.zoom = 1;
    }
    for (const v of this._activeMemoryVisuals) {
      if (v && !v.destroyed) v.destroy();
    }
    this._activeMemoryVisuals = [];
  }
}
