/**
 * draw.js — Shared procedural drawing helpers.
 *
 * All game art is drawn in code. These helpers reduce repetition.
 */

/**
 * Draw a simple gradient rectangle (top to bottom) on a Graphics object.
 * Uses multiple thin horizontal lines to fake a gradient since Phaser
 * Graphics doesn't have a native gradient fill.
 *
 * @param {Phaser.GameObjects.Graphics} g
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {number} colorTop — hex colour, e.g. 0x1a1a2e
 * @param {number} colorBot — hex colour
 * @param {number} [steps=32] — number of bands (more = smoother)
 */
export function drawGradientRect(g, x, y, w, h, colorTop, colorBot, steps = 32) {
  const bandH = h / steps;
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const color = lerpColor(colorTop, colorBot, t);
    g.fillStyle(color, 1);
    g.fillRect(x, y + i * bandH, w, bandH + 1); // +1 avoids gaps
  }
}

/**
 * Linearly interpolate between two hex colours.
 */
export function lerpColor(a, b, t) {
  const ar = (a >> 16) & 0xff, ag = (a >> 8) & 0xff, ab = a & 0xff;
  const br = (b >> 16) & 0xff, bg = (b >> 8) & 0xff, bb = b & 0xff;
  const r = Math.round(ar + (br - ar) * t);
  const gc = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (gc << 8) | bl;
}

/**
 * Draw a simple silhouette building.
 */
export function drawBuilding(g, x, y, w, h, color = 0x1a1a2e) {
  g.fillStyle(color, 1);
  g.fillRect(x, y - h, w, h);
  // Windows
  const winColor = 0x2a2a4a;
  const winW = w * 0.15;
  const winH = h * 0.08;
  const cols = 3;
  const rows = Math.floor(h / 40);
  const padX = (w - cols * winW) / (cols + 1);
  const padY = h / (rows + 1);
  g.fillStyle(winColor, 0.5);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      g.fillRect(
        x + padX + c * (winW + padX),
        y - h + padY + r * padY,
        winW,
        winH
      );
    }
  }
}

/**
 * Draw a star (small dot) at a position.
 */
export function drawStar(g, x, y, radius = 1.5, color = 0xffffff, alpha = 0.6) {
  g.fillStyle(color, alpha);
  g.fillCircle(x, y, radius);
}
