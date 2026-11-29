/**
 * parallax.js — 3-layer parallax background system.
 *
 * Each layer is a Phaser Graphics object drawn with procedural art.
 * The layers scroll at different speeds relative to the camera.
 *
 * Usage:
 *   const parallax = createParallax(scene, drawFunctions, worldWidth);
 *   // in update:
 *   updateParallax(parallax, scene.cameras.main);
 */

/**
 * Create three parallax layers.
 *
 * @param {Phaser.Scene} scene
 * @param {{ far: Function, mid: Function, near: Function }} drawFns
 *   Each receives (graphics, worldWidth, canvasHeight) and draws the layer.
 * @param {number} worldWidth — total scrollable width
 * @returns {object} parallax handle for updateParallax()
 */
export function createParallax(scene, drawFns, worldWidth) {
  const h = scene.scale.height;

  const far = scene.add.graphics();
  far.setScrollFactor(0.1, 0); // almost static
  drawFns.far(far, worldWidth, h);
  far.setDepth(-30);

  const mid = scene.add.graphics();
  mid.setScrollFactor(0.4, 0);
  drawFns.mid(mid, worldWidth, h);
  mid.setDepth(-20);

  const near = scene.add.graphics();
  near.setScrollFactor(0.7, 0);
  drawFns.near(near, worldWidth, h);
  near.setDepth(-10);

  return { far, mid, near };
}

/**
 * (Optional) If layers need per-frame updates, call this in update().
 * Currently layers use scrollFactor so Phaser handles it automatically.
 */
export function updateParallax(/* parallax, camera */) {
  // scrollFactor handles movement — this is a hook for future effects.
}
