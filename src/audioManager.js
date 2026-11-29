/**
 * audioManager.js — Howler-based audio system for LOST.
 *
 * - Starts only after New Game / Continue click ('game:started').
 * - Loops & crossfades ambience tracks (wind + distant train).
 * - Pans spatial child whispers left/right and emits subtitles.
 * - Ducks ambience smoothly during Stillness and whispers.
 * - Respects master volume and mute settings.
 */

import { Howl, Howler } from 'howler';
import bus from './bus';
import store from './store';

const BASE_AMB_VOL = {
  wind: 0.34,
  train: 0.14,
  city: 0.32,
};

class AudioManager {
  constructor() {
    this._initialized = false;
    this._started = false;
    this._duckFactor = 1; // 1 = full ambience, <1 = ducked
    this._ambience = {};
    this._sfx = {};
    this._areaProfile = { wind: 1, train: 1 };
    this._restoreTimer = null;
  }

  init() {
    if (this._initialized) return;
    this._initialized = true;

    try {
      this._ambience.wind = new Howl({
        src: ['./audio/wind.wav'],
        loop: true,
        volume: 0,
      });

      this._ambience.train = new Howl({
        src: ['./audio/train.wav'],
        loop: true,
        volume: 0,
      });

      this._ambience.city = new Howl({
        src: ['./audio/city.wav'],
        loop: true,
        volume: 0,
      });

      this._sfx.chime = new Howl({
        src: ['./audio/chime.wav'],
        volume: 0.42,
      });

      this._sfx.footstep = new Howl({
        src: ['./audio/footsteps.wav'],
        volume: 0.22,
      });

      this._sfx.whisper = new Howl({
        src: ['./audio/whisper-breath.wav'],
        volume: 0.48,
      });
    } catch (err) {
      console.warn('[audioManager] Failed to load audio assets:', err);
    }

    this.applySettings(store.state.settings);

    bus.on('settings:changed', (settings) => this.applySettings(settings));
    bus.on('store:replaced', (state) => this.applySettings(state?.settings));
    bus.on('game:started', () => this.start());
    bus.on('area:entered', ({ area }) => this.crossfadeForArea(area));
    bus.on('clue:found', () => this.playChime());
    bus.on('memory:found', () => this.playChime());
    bus.on('game:restart', () => this.fadeOutAll(500));
  }

  /** Apply master volume and mute state via Howler. */
  applySettings(settings) {
    if (!settings) return;
    const vol = typeof settings.volume === 'number' ? settings.volume : 0.8;
    const muted = Boolean(settings.muted);
    Howler.volume(Math.max(0, Math.min(1, vol)));
    Howler.mute(muted);
  }

  /** Start looping ambience after New Game or Continue click. */
  start() {
    if (this._started) return;
    this._started = true;

    try {
      if (this._ambience.wind && !this._ambience.wind.playing()) {
        this._ambience.wind.play();
        this._ambience.wind.fade(0, BASE_AMB_VOL.wind * (this._areaProfile.wind ?? 1) * this._duckFactor, 1200);
      }
      if (this._ambience.train && !this._ambience.train.playing()) {
        this._ambience.train.play();
        this._ambience.train.fade(0, BASE_AMB_VOL.train * (this._areaProfile.train ?? 1) * this._duckFactor, 1600);
      }
      if (this._ambience.city && !this._ambience.city.playing()) {
        this._ambience.city.play();
        this._ambience.city.fade(0, BASE_AMB_VOL.city * (this._areaProfile.city ?? 0) * this._duckFactor, 1200);
      }
    } catch (err) {
      console.warn('[audioManager] Autoplay blocked or audio error:', err);
    }
  }

  /** Crossfade ambience layers when moving between areas. */
  crossfadeForArea(areaId) {
    const profiles = {
      station: { wind: 1.0, train: 1.0, city: 0.0 },
      house: { wind: 0.42, train: 0.08, city: 0.0 },
      city: { wind: 0.25, train: 0.12, city: 1.0 },
      school: { wind: 0.5, train: 0.1, city: 0.05 },
      river: { wind: 0.85, train: 0.0, city: 0.0 },
      garden: { wind: 0.45, train: 0.0, city: 0.0 },
    };

    this._areaProfile = profiles[areaId] || profiles.station;
    if (!this._started) return;

    this._fadeAmbienceTo(this._duckFactor, 1200);
  }

  /**
   * Smoothly duck (or restore) ambience volume.
   * @param {number} factor — 0.25 (softened) to 1.0 (full)
   * @param {number} [durationMs=400]
   */
  duckAmbience(factor, durationMs = 400) {
    const clamped = Math.max(0.12, Math.min(1, factor));
    if (Math.abs(clamped - this._duckFactor) < 0.02) return;
    this._duckFactor = clamped;
    if (!this._started) return;
    this._fadeAmbienceTo(clamped, durationMs);
  }

  _fadeAmbienceTo(duckFactor, durationMs) {
    for (const [key, howl] of Object.entries(this._ambience)) {
      if (!howl) continue;
      const target = (BASE_AMB_VOL[key] || 0.2) * (this._areaProfile[key] ?? 1) * duckFactor;
      try {
        howl.fade(howl.volume(), target, durationMs);
      } catch {
        // ignore if unloaded
      }
    }
  }

  /**
   * Play a spatially panned whisper breath + emit its subtitle so every
   * whisper is understandable without sound.
   *
   * @param {object} opts
   * @param {string} opts.text — subtitle line
   * @param {string} [opts.speaker='Child\'s Whisper']
   * @param {number} [opts.pan=-0.65] — -1 (left) to +1 (right)
   * @param {number} [opts.duration=4200] — subtitle display ms
   */
  playWhisper({ text, speaker = 'Distant Whisper', pan = -0.65, duration = 4200 }) {
    // Duck ambience briefly for clarity
    this.duckAmbience(0.32, 350);
    if (this._restoreTimer) clearTimeout(this._restoreTimer);
    this._restoreTimer = setTimeout(() => {
      this.duckAmbience(1, 900);
    }, Math.min(duration, 2600));

    if (this._sfx.whisper && this._started) {
      try {
        const id = this._sfx.whisper.play();
        this._sfx.whisper.stereo(Math.max(-1, Math.min(1, pan)), id);
        this._sfx.whisper.rate(0.95 + Math.random() * 0.1, id);
      } catch {
        // Subtitle ensures accessibility even if audio fails
      }
    }

    if (text) {
      bus.emit('subtitle:show', {
        speaker,
        text,
        side: pan < -0.15 ? 'left' : pan > 0.15 ? 'right' : 'center',
        duration,
      });
    }
  }

  playChime() {
    if (!this._sfx.chime || !this._started) return;
    try {
      this._sfx.chime.play();
    } catch {
      // ignore
    }
  }

  playFootstep(pan = 0) {
    if (!this._sfx.footstep || !this._started) return;
    try {
      const id = this._sfx.footstep.play();
      this._sfx.footstep.stereo(Math.max(-0.4, Math.min(0.4, pan)), id);
      this._sfx.footstep.rate(0.92 + Math.random() * 0.16, id);
    } catch {
      // ignore
    }
  }

  fadeOutAll(durationMs = 500) {
    this._started = false;
    this._duckFactor = 1;
    for (const howl of Object.values(this._ambience)) {
      if (howl && howl.playing()) {
        howl.fade(howl.volume(), 0, durationMs);
        setTimeout(() => {
          if (!this._started) howl.stop();
        }, durationMs + 50);
      }
    }
  }
}

const audioManager = new AudioManager();
export default audioManager;
