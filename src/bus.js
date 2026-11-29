/**
 * bus.js — Lightweight event bus linking Phaser ↔ React.
 *
 * Usage:
 *   import bus from './bus';
 *   bus.on('clue:found', handler);
 *   bus.emit('clue:found', { id: 1 });
 *   bus.off('clue:found', handler);
 */

class EventBus {
  constructor() {
    this._listeners = {};
  }

  on(event, fn) {
    if (!this._listeners[event]) this._listeners[event] = [];
    this._listeners[event].push(fn);
    return this; // allow chaining
  }

  off(event, fn) {
    const list = this._listeners[event];
    if (!list) return this;
    this._listeners[event] = list.filter((f) => f !== fn);
    return this;
  }

  emit(event, payload) {
    const list = this._listeners[event];
    if (!list) return;
    for (const fn of list) {
      try {
        fn(payload);
      } catch (err) {
        console.error(`[bus] Error in listener for "${event}":`, err);
      }
    }
  }

  /** Remove all listeners (useful on game destroy). */
  clear() {
    this._listeners = {};
  }
}

const bus = new EventBus();
export default bus;
