/**
 * store.js — Reactive game state using a Proxy.
 *
 * Phaser writes to it; React reads via useStore() hook.
 * The save system serialises this to localStorage.
 */

import { useState, useEffect } from 'react';
import bus from './bus';

export const SAVE_VERSION = 3;

/** Default initial state for a new game. */
export function defaultState() {
  return {
    version: SAVE_VERSION,
    area: 'station',
    position: { x: 400, y: 580 },
    clues: [],
    upgrades: [],
    puzzles: [],
    whispers: [],
    memories: [],
    choices: {},
    flags: {
      controlsShown: false,
    },
    settings: {
      volume: 0.8,
      muted: false,
      reducedMotion: false,
    },
    finished: null,
    timestamp: Date.now(),
  };
}

let _state = defaultState();

/**
 * Wrap a state object in a deep Proxy that emits 'store:changed'
 * on any mutation so React components can re-render.
 */
function makeProxy(obj) {
  return new Proxy(obj, {
    set(target, prop, value) {
      target[prop] = value;
      bus.emit('store:changed', { key: prop, value });
      return true;
    },
    get(target, prop) {
      const val = target[prop];
      if (val && typeof val === 'object' && !Array.isArray(val)) {
        return makeProxy(val);
      }
      return val;
    },
  });
}

const store = {
  /** Get the proxied state. */
  get state() {
    return makeProxy(_state);
  },

  /** Get a raw (non-proxied) snapshot for serialisation. */
  getSnapshot() {
    return JSON.parse(JSON.stringify(_state));
  },

  /** Replace the entire state (e.g. on load). */
  replace(newState) {
    _state = newState;
    bus.emit('store:replaced', _state);
  },

  /** Reset to default (new game), optionally preserving user settings. */
  reset(preserveSettings = true) {
    const prevSettings = preserveSettings && _state.settings
      ? { ..._state.settings }
      : null;
    _state = defaultState();
    if (prevSettings) {
      _state.settings = prevSettings;
    }
    bus.emit('store:replaced', _state);
  },

  /** Helper: record a unique clue ID. */
  addClue(id) {
    if (!Array.isArray(_state.clues)) _state.clues = [];
    if (!_state.clues.includes(id)) {
      _state.clues = [..._state.clues, id];
      bus.emit('store:changed', { key: 'clues', value: _state.clues });
    }
  },

  /** Helper: record a unique upgrade ID. */
  addUpgrade(id) {
    if (!Array.isArray(_state.upgrades)) _state.upgrades = [];
    if (!_state.upgrades.includes(id)) {
      _state.upgrades = [..._state.upgrades, id];
      bus.emit('store:changed', { key: 'upgrades', value: _state.upgrades });
    }
  },

  /** Helper: record a unique solved puzzle ID. */
  addPuzzle(id) {
    if (!Array.isArray(_state.puzzles)) _state.puzzles = [];
    if (!_state.puzzles.includes(id)) {
      _state.puzzles = [..._state.puzzles, id];
      bus.emit('store:changed', { key: 'puzzles', value: _state.puzzles });
    }
  },

  /** Helper: record a unique whisper ID. */
  addWhisper(id) {
    if (!Array.isArray(_state.whispers)) _state.whispers = [];
    if (!_state.whispers.includes(id)) {
      _state.whispers = [..._state.whispers, id];
      bus.emit('store:changed', { key: 'whispers', value: _state.whispers });
    }
  },

  /** Helper: record a unique memory ID (triggered once). */
  addMemory(id) {
    if (!Array.isArray(_state.memories)) _state.memories = [];
    if (!_state.memories.includes(id)) {
      _state.memories = [..._state.memories, id];
      bus.emit('store:changed', { key: 'memories', value: _state.memories });
    }
  },
};

/**
 * React hook to subscribe to store updates.
 * Returns a fresh snapshot whenever store mutates or is replaced.
 */
export function useStore() {
  const [snapshot, setSnapshot] = useState(() => store.getSnapshot());

  useEffect(() => {
    const refresh = () => setSnapshot(store.getSnapshot());
    bus.on('store:changed', refresh);
    bus.on('store:replaced', refresh);
    return () => {
      bus.off('store:changed', refresh);
      bus.off('store:replaced', refresh);
    };
  }, []);

  return snapshot;
}

export default store;
