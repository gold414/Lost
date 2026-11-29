/**
 * audio.js — Thin wrapper around audioManager.js for backward compatibility.
 */
import audioManager from './audioManager';

export function initAudio() {
  audioManager.init();
}

export function applyAudioSettings(settings) {
  audioManager.applySettings(settings);
}

export default audioManager;
