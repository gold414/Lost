/**
 * save.js — One versioned localStorage key ('lost_save').
 *
 * Saves on:
 *  - entering an area ('area:entered')
 *  - solving a puzzle ('puzzle:solved')
 *  - finding a clue ('clue:found')
 *  - hearing a whisper ('whisper:heard')
 *  - making a choice ('choice:made')
 *  - finishing ('game:finished')
 *
 * Wraps reads, writes and parsing in try/catch.
 * Validates all fields, migrates known old versions,
 * reports corrupt/unknown saves gently, and handles unavailable storage.
 */

import store, { defaultState, SAVE_VERSION } from './store';
import bus from './bus';
import areas from './content/areas';

export const SAVE_KEY = 'lost_save';
const KNOWN_AREAS = new Set(areas.map((a) => a.id));

let storageAvailable = null;
let autoSaveBound = false;

function isPlainObject(val) {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

/** Check whether localStorage can be read and written safely. */
export function checkStorageAvailable() {
  try {
    const testKey = '__lost_storage_test__';
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
    storageAvailable = true;
    return true;
  } catch {
    storageAvailable = false;
    bus.emit('save:unavailable', {
      message: 'Browser storage is unavailable. You can keep playing, though progress will not be kept.',
    });
    return false;
  }
}

export function isStorageUnavailable() {
  if (storageAvailable === null) {
    checkStorageAvailable();
  }
  return storageAvailable === false;
}

/**
 * Migrate known older save formats to SAVE_VERSION (2).
 * Returns { ok: true, data } or { ok: false, reason }.
 */
export function migrateSave(raw) {
  if (!isPlainObject(raw)) {
    return { ok: false, reason: 'corrupt' };
  }

  // Reject unknown future versions or invalid negative/non-number versions
  if (raw.version !== undefined) {
    if (typeof raw.version !== 'number' || !Number.isInteger(raw.version) || raw.version < 0) {
      return { ok: false, reason: 'corrupt' };
    }
    if (raw.version > SAVE_VERSION) {
      return { ok: false, reason: 'unknown_version' };
    }
  }

  const data = JSON.parse(JSON.stringify(raw));
  const version = data.version === undefined ? 0 : data.version;

  // Version 0 (legacy unversioned prototype save) -> Version 1
  if (version === 0) {
    data.version = 1;
    if (!data.area) data.area = 'station';
    if (!isPlainObject(data.position)) data.position = { x: 400, y: 580 };
    if (!Array.isArray(data.clues)) data.clues = [];
    if (!Array.isArray(data.upgrades)) data.upgrades = [];
    if (!isPlainObject(data.choices)) data.choices = {};
    if (!isPlainObject(data.flags)) data.flags = { controlsShown: false };
    if (typeof data.timestamp !== 'number') data.timestamp = Date.now();
  }

  // Version 1 (P0 schema) -> Version 2
  if (data.version === 1) {
    data.version = 2;
    if (!Array.isArray(data.puzzles)) data.puzzles = [];
    if (!Array.isArray(data.whispers)) data.whispers = [];
    if (!isPlainObject(data.settings)) {
      data.settings = { volume: 0.8, muted: false, reducedMotion: false };
    }
    if (data.finished === undefined) data.finished = null;
    // Migrate old snake_case flag if present
    if (isPlainObject(data.flags) && data.flags.controls_shown !== undefined && data.flags.controlsShown === undefined) {
      data.flags.controlsShown = Boolean(data.flags.controls_shown);
      delete data.flags.controls_shown;
    }
  }

  // Version 2 -> Version 3 (adds memories array for Stillness discoveries)
  if (data.version === 2) {
    data.version = 3;
    if (!Array.isArray(data.memories)) data.memories = [];
  }

  return { ok: true, data };
}

/**
 * Validate every field of a migrated save object.
 */
export function validateSave(data) {
  if (!isPlainObject(data)) return false;
  if (data.version !== SAVE_VERSION) return false;

  // Area must be a known area id
  if (typeof data.area !== 'string' || !KNOWN_AREAS.has(data.area)) return false;

  // Position must have finite x and y
  if (
    !isPlainObject(data.position) ||
    typeof data.position.x !== 'number' || !Number.isFinite(data.position.x) ||
    typeof data.position.y !== 'number' || !Number.isFinite(data.position.y)
  ) {
    return false;
  }

  // Clues & upgrades: arrays of valid integer IDs (1..5)
  if (!Array.isArray(data.clues) || !data.clues.every((c) => Number.isInteger(c) && c >= 1 && c <= 5)) {
    return false;
  }
  if (!Array.isArray(data.upgrades) || !data.upgrades.every((u) => Number.isInteger(u) && u >= 1 && u <= 5)) {
    return false;
  }

  // Puzzles, whispers, & memories: arrays of non-empty strings
  if (!Array.isArray(data.puzzles) || !data.puzzles.every((p) => typeof p === 'string' && p.length > 0)) {
    return false;
  }
  if (!Array.isArray(data.whispers) || !data.whispers.every((w) => typeof w === 'string' && w.length > 0)) {
    return false;
  }
  if (!Array.isArray(data.memories) || !data.memories.every((m) => typeof m === 'string' && m.length > 0)) {
    return false;
  }

  // Choices & flags: plain objects
  if (!isPlainObject(data.choices)) return false;
  if (!isPlainObject(data.flags)) return false;

  // Settings
  if (!isPlainObject(data.settings)) return false;
  if (typeof data.settings.volume !== 'number' || !Number.isFinite(data.settings.volume) || data.settings.volume < 0 || data.settings.volume > 1) {
    return false;
  }
  if (typeof data.settings.muted !== 'boolean') return false;
  if (typeof data.settings.reducedMotion !== 'boolean') return false;

  // Finished: null or string
  if (data.finished !== null && typeof data.finished !== 'string') return false;

  // Timestamp
  if (typeof data.timestamp !== 'number' || !Number.isFinite(data.timestamp)) return false;

  return true;
}

/**
 * Inspect localStorage without mutating store.
 * Returns { status: 'none' | 'valid' | 'corrupt' | 'unavailable', data?, reason? }.
 */
export function inspectSave() {
  if (!checkStorageAvailable()) {
    return { status: 'unavailable' };
  }

  let rawText = null;
  try {
    rawText = window.localStorage.getItem(SAVE_KEY);
  } catch (err) {
    console.warn('[save] Read failed:', err);
    storageAvailable = false;
    bus.emit('save:unavailable', {
      message: 'Browser storage cannot be read. Progress will not be kept.',
    });
    return { status: 'unavailable' };
  }

  if (!rawText) {
    return { status: 'none' };
  }

  let parsed = null;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    console.warn('[save] Corrupt JSON in save:', err);
    return { status: 'corrupt', reason: 'corrupt_json' };
  }

  const migrated = migrateSave(parsed);
  if (!migrated.ok) {
    return { status: 'corrupt', reason: migrated.reason };
  }

  if (!validateSave(migrated.data)) {
    return { status: 'corrupt', reason: 'invalid_fields' };
  }

  return { status: 'valid', data: migrated.data };
}

/** Save current store state to localStorage. */
export function saveGame(reason = 'manual') {
  if (isStorageUnavailable()) {
    return false;
  }

  const data = store.getSnapshot();
  data.version = SAVE_VERSION;
  data.timestamp = Date.now();

  if (!validateSave(data)) {
    console.warn('[save] Refusing to write invalid state snapshot:', data);
    return false;
  }

  try {
    const serialized = JSON.stringify(data);
    window.localStorage.setItem(SAVE_KEY, serialized);
    bus.emit('save:saved', { reason, timestamp: data.timestamp });
    return true;
  } catch (err) {
    console.warn('[save] Write failed:', err);
    storageAvailable = false;
    bus.emit('save:unavailable', {
      message: 'Could not save to browser storage. You can keep playing, though progress will not be kept.',
    });
    return false;
  }
}

/**
 * Load save from localStorage into store.
 * Returns { ok: true, data } or { ok: false, status, reason }.
 */
export function loadGame() {
  const result = inspectSave();
  if (result.status !== 'valid') {
    return { ok: false, status: result.status, reason: result.reason };
  }

  const defaults = defaultState();
  const merged = {
    ...defaults,
    ...result.data,
    position: { ...defaults.position, ...result.data.position },
    choices: { ...result.data.choices },
    flags: { ...defaults.flags, ...result.data.flags },
    settings: { ...defaults.settings, ...result.data.settings },
  };

  store.replace(merged);
  // Persist migrated schema if version changed
  try {
    const currentRaw = window.localStorage.getItem(SAVE_KEY);
    if (currentRaw) {
      const orig = JSON.parse(currentRaw);
      if (orig.version !== SAVE_VERSION) {
        saveGame('migrate');
      }
    }
  } catch {
    // Non-fatal
  }

  return { ok: true, data: merged };
}

/** Returns true ONLY if a valid save exists. */
export function hasSave() {
  return inspectSave().status === 'valid';
}

/** Delete saved game safely. */
export function deleteSave() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(SAVE_KEY);
    }
  } catch (err) {
    console.warn('[save] Could not delete save:', err);
  }
  bus.emit('save:cleared');
}

/**
 * Bind automatic saves to the 6 required narrative events.
 * Safe to call multiple times (guards against duplicate listeners).
 */
export function initSaveSystem() {
  if (autoSaveBound) return;
  autoSaveBound = true;

  bus.on('area:entered', (payload) => {
    if (payload?.area && KNOWN_AREAS.has(payload.area)) {
      store.state.area = payload.area;
    }
    if (typeof payload?.x === 'number' && typeof payload?.y === 'number') {
      store.state.position = { x: payload.x, y: payload.y };
    }
    saveGame('area:entered');
  });

  bus.on('puzzle:solved', (payload) => {
    if (payload?.id) store.addPuzzle(payload.id);
    saveGame('puzzle:solved');
  });

  bus.on('clue:found', (payload) => {
    if (payload?.id) store.addClue(payload.id);
    saveGame('clue:found');
  });

  bus.on('whisper:heard', (payload) => {
    if (payload?.id) store.addWhisper(payload.id);
    saveGame('whisper:heard');
  });

  bus.on('memory:found', (payload) => {
    if (payload?.id) store.addMemory(payload.id);
    saveGame('memory:found');
  });

  bus.on('choice:made', (payload) => {
    if (payload?.id) {
      store.state.choices[payload.id] = payload.value;
    }
    saveGame('choice:made');
  });

  bus.on('game:finished', (payload) => {
    store.state.finished = payload?.ending || 'complete';
    saveGame('game:finished');
  });

  bus.on('settings:changed', () => {
    // Update existing save with settings if one exists so preferences persist
    if (hasSave()) {
      saveGame('settings:changed');
    }
  });
}
