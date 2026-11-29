/**
 * controls.js — Key bindings with focus guard.
 *
 * When bus emits 'ui:focus' true, all game key processing is suppressed
 * so typing in React text fields doesn't move the Traveller.
 */
import Phaser from 'phaser';
import bus from '../../bus';

let uiFocused = false;

bus.on('ui:focus', (focused) => {
  uiFocused = focused;
});

/**
 * Create cursor + WASD key objects for a scene.
 * Returns { cursors, wasd, interact, pause, isBlocked }.
 */
export function createControls(scene) {
  const cursors = scene.input.keyboard.createCursorKeys();
  const wasd = scene.input.keyboard.addKeys({
    up: Phaser.Input.Keyboard.KeyCodes.W,
    down: Phaser.Input.Keyboard.KeyCodes.S,
    left: Phaser.Input.Keyboard.KeyCodes.A,
    right: Phaser.Input.Keyboard.KeyCodes.D,
  });
  const interact = scene.input.keyboard.addKey(
    Phaser.Input.Keyboard.KeyCodes.E
  );
  const pause = scene.input.keyboard.addKey(
    Phaser.Input.Keyboard.KeyCodes.ESC
  );

  return {
    cursors,
    wasd,
    interact,
    pause,

    /** True when React UI has focus — game keys should be ignored. */
    get isBlocked() {
      return uiFocused;
    },

    /** Convenience: is left pressed? */
    get left() {
      return !uiFocused && (cursors.left.isDown || wasd.left.isDown);
    },
    get right() {
      return !uiFocused && (cursors.right.isDown || wasd.right.isDown);
    },
    get up() {
      return !uiFocused && (cursors.up.isDown || wasd.up.isDown);
    },
    get down() {
      return !uiFocused && (cursors.down.isDown || wasd.down.isDown);
    },
    justInteract() {
      return !uiFocused && Phaser.Input.Keyboard.JustDown(interact);
    },
    justUp() {
      return !uiFocused && Phaser.Input.Keyboard.JustDown(cursors.up)
        || (!uiFocused && Phaser.Input.Keyboard.JustDown(wasd.up));
    },
    justDown() {
      return !uiFocused && Phaser.Input.Keyboard.JustDown(cursors.down)
        || (!uiFocused && Phaser.Input.Keyboard.JustDown(wasd.down));
    },
  };
}
