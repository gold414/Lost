/**
 * Interactable.js — Base for objects the player can interact with.
 *
 * Displays a soft pulsing glow when the Traveller is within range.
 * Press E to trigger the onInteract callback (or optional W/S callbacks).
 */
import store from '../../store';

const RANGE = 64; // interaction range in px

export default class Interactable {
  /**
   * @param {Phaser.Scene} scene
   * @param {number} x
   * @param {number} y
   * @param {object} opts
   * @param {Function} opts.draw — (graphics) => void, draws the object
   * @param {Function} opts.onInteract — called when player presses E nearby
   * @param {Function} [opts.onUp] — optional callback when player presses W/Up nearby
   * @param {Function} [opts.onDown] — optional callback when player presses S/Down nearby
   * @param {string}   [opts.label] — name shown in hint
   * @param {string}   [opts.promptText='[E]'] — custom prompt text
   * @param {number}   [opts.glowColor=0x6688cc]
   */
  constructor(scene, x, y, opts) {
    this.scene = scene;
    this.worldX = x;
    this.worldY = y;
    this.onInteract = opts.onInteract || (() => {});
    this.onUp = opts.onUp || null;
    this.onDown = opts.onDown || null;
    this.label = opts.label || '';
    this.glowColor = opts.glowColor || 0x6688cc;
    this.inRange = false;
    this.interacted = false;

    // Glow circle behind the object
    this.glow = scene.add.graphics();
    this.glow.setDepth(0);
    this._drawGlow(0);

    // The object graphic
    this.graphic = scene.add.graphics();
    this.graphic.setDepth(5);
    if (opts.draw) opts.draw(this.graphic);
    this.graphic.setPosition(x, y);

    // Prompt text
    this.prompt = scene.add.text(x, y - 30, opts.promptText || '[E]', {
      fontFamily: 'Georgia',
      fontSize: '14px',
      color: '#aabbdd',
      align: 'center',
    });
    this.prompt.setOrigin(0.5, 1);
    this.prompt.setDepth(15);
    this.prompt.setAlpha(0);

    // Glow tween (pulsing)
    this._glowTween = null;
    this._glowAlpha = 0;
  }

  /** Call every frame with the traveller's x position. */
  update(travellerX) {
    const dist = Math.abs(travellerX - this.worldX);
    const wasInRange = this.inRange;
    this.inRange = dist < RANGE;

    if (this.inRange && !wasInRange) {
      this._startGlow();
    } else if (!this.inRange && wasInRange) {
      this._stopGlow();
    }

    if (this.inRange) {
      this._drawGlow(this._glowAlpha);
    }
  }

  /** Try to interact. Returns true if interaction happened. */
  tryInteract() {
    if (!this.inRange) return false;
    this.onInteract();
    this.interacted = true;
    return true;
  }

  /** Try vertical enter/sit action (W / Up). */
  tryUp() {
    if (!this.inRange || !this.onUp) return false;
    this.onUp();
    return true;
  }

  /** Try vertical leave/stand action (S / Down). */
  tryDown() {
    if (!this.inRange || !this.onDown) return false;
    this.onDown();
    return true;
  }

  _startGlow() {
    const reducedMotion = Boolean(store.state.settings?.reducedMotion);
    if (this._glowTween) this._glowTween.stop();

    if (reducedMotion) {
      this._glowAlpha = 0.28;
      this.prompt.setAlpha(1);
    } else {
      this._glowAlpha = 0;
      this._glowTween = this.scene.tweens.add({
        targets: this,
        _glowAlpha: 0.4,
        duration: 600,
        ease: 'Sine.easeInOut',
        yoyo: true,
        repeat: -1,
      });
      this.scene.tweens.add({
        targets: this.prompt,
        alpha: 1,
        duration: 300,
      });
    }
  }

  _stopGlow() {
    const reducedMotion = Boolean(store.state.settings?.reducedMotion);
    if (this._glowTween) this._glowTween.stop();
    this._glowAlpha = 0;
    this._drawGlow(0);
    if (reducedMotion) {
      this.prompt.setAlpha(0);
    } else {
      this.scene.tweens.add({
        targets: this.prompt,
        alpha: 0,
        duration: 200,
      });
    }
  }

  _drawGlow(alpha) {
    this.glow.clear();
    if (alpha <= 0) return;
    this.glow.fillStyle(this.glowColor, alpha);
    this.glow.fillCircle(this.worldX, this.worldY, 30);
  }

  destroy() {
    if (this._glowTween) this._glowTween.stop();
    this.glow.destroy();
    this.graphic.destroy();
    this.prompt.destroy();
  }
}

export { RANGE };
