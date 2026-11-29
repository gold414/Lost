/**
 * Traveller.js — Side-view player character drawn entirely in code.
 *
 * Designed for atmospheric silhouette readability:
 * - Sculpted rain-hood with soft rim highlight and shadowed profile
 * - Layered long coat with forward-lean walk posture & calm stillness posture
 * - Articulated two-leg stride cycle + seated bench pose
 * - Flowing two-segment scarf that trails with movement and station wind
 * - Soft ground contact shadow & synced footstep audio
 */
import Phaser from 'phaser';
import store from '../../store';
import audioManager from '../../audioManager';

const WIDTH = 64;
const HEIGHT = 76;
const ACCEL = 600;     // px/s²
const MAX_SPEED = 200; // px/s
const DRAG = 520;      // px/s² deceleration

export default class Traveller {
  /**
   * @param {Phaser.Scene} scene
   * @param {number} x — world x
   * @param {number} y — world y (feet position)
   */
  constructor(scene, x, y) {
    this.scene = scene;
    this.time = 0;
    this.walkPhase = 0;
    this._prevStepSin = 0;
    this.facing = 1; // 1 = right, -1 = left
    this.isWalking = false;
    this.isSeated = false;
    this.stillnessRatio = 0; // 0..1 driven by StillnessSystem for posture
    this.warmthGlow = 0;     // 0..1 when near lanterns

    // RenderTexture anchored at feet (0.5, 1)
    this.rt = scene.add.renderTexture(x, y, WIDTH, HEIGHT);
    this.rt.setOrigin(0.5, 1);
    this.rt.setDepth(10);

    // Offscreen graphics used to draw each frame cleanly
    this._gfx = scene.add.graphics();
    this._gfx.setVisible(false);

    // Physics body for smooth acceleration & world bounds
    scene.physics.world.enable(this.rt);
    /** @type {Phaser.Physics.Arcade.Body} */
    this.body = this.rt.body;
    this.body.setSize(22, 12);
    this.body.setOffset((WIDTH - 22) / 2, HEIGHT - 12);
    this.body.setMaxVelocity(MAX_SPEED, 0);
    this.body.setDrag(DRAG, 0);
    this.body.setCollideWorldBounds(true);

    this._draw();
  }

  /** Current world-X of the traveller's feet. */
  get x() { return this.rt.x; }
  set x(v) { this.rt.x = v; }

  /** Current world-Y of the traveller's feet. */
  get y() { return this.rt.y; }

  /** Immediately halt movement (e.g. when a UI panel opens). */
  halt() {
    if (this.body) {
      this.body.setAccelerationX(0);
      this.body.setVelocity(0, 0);
    }
    this.isWalking = false;
  }

  /** Update every frame. Call from scene.update(). */
  update(dt, controls) {
    if (controls.isBlocked) {
      this.halt();
      return;
    }

    this.time += dt;

    if (this.isSeated) {
      this.halt();
      this._draw();
      return;
    }

    // Acceleration-based horizontal movement
    this.isWalking = false;
    if (controls.left) {
      this.body.setAccelerationX(-ACCEL);
      this.facing = -1;
      this.isWalking = true;
    } else if (controls.right) {
      this.body.setAccelerationX(ACCEL);
      this.facing = 1;
      this.isWalking = true;
    } else {
      this.body.setAccelerationX(0);
    }

    const speedRatio = Math.min(1, Math.abs(this.body.velocity.x) / MAX_SPEED);
    if (this.isWalking || speedRatio > 0.12) {
      this.walkPhase += dt * (4.5 + speedRatio * 5.0);
      // Soft footstep at stride nadir
      const stepSin = Math.sin(this.walkPhase);
      if (this.isWalking && ((this._prevStepSin < 0 && stepSin >= 0) || (this._prevStepSin > 0 && stepSin <= 0))) {
        audioManager.playFootstep(this.facing * 0.1);
      }
      this._prevStepSin = stepSin;
    } else {
      this.walkPhase = 0;
      this._prevStepSin = 0;
    }

    this._draw();
  }

  /** Procedurally draw the side-view traveller silhouette. */
  _draw() {
    const g = this._gfx;
    g.clear();

    const reducedMotion = Boolean(store.state.settings?.reducedMotion);
    const speedRatio = this.body ? Math.min(1, Math.abs(this.body.velocity.x) / MAX_SPEED) : 0;
    const moving = this.isWalking || speedRatio > 0.12;

    const cx = WIDTH / 2;
    const groundY = HEIGHT - 3;

    // Flip sprite horizontally for left/right facing
    this.rt.setFlipX(this.facing === -1);

    const breath = reducedMotion ? 0 : Math.sin(this.time * 2.1) * 1.1;
    const strideBob = (!reducedMotion && moving && !this.isSeated)
      ? Math.abs(Math.cos(this.walkPhase)) * -2.2
      : 0;
    const lean = (!this.isSeated && moving) ? 2.5 * speedRatio : 0;
    const calmTilt = this.stillnessRatio * 1.6;
    const seatDrop = this.isSeated ? 9 : 0;

    // --- 1. Ground contact shadow ---
    g.fillStyle(0x05060b, this.isSeated ? 0.25 : 0.42);
    g.fillEllipse(cx, groundY + 1, this.isSeated ? 26 : 24, 5);

    // --- 2. Trailing Scarf (behind coat & hood) ---
    const scarfWave = reducedMotion
      ? 0
      : Math.sin(this.time * (moving ? 7 : 2.3)) * (moving ? 3.2 : 1.6);
    const scarfTrail = moving ? -10 - speedRatio * 7 : -5;
    const scarfColor = 0x9b4d6e;
    const scarfHi = 0xc27092;

    const neckX = cx - 1 + lean * 0.6;
    const neckY = 30 + breath + strideBob + seatDrop;

    g.fillStyle(scarfColor, 0.95);
    g.beginPath();
    g.moveTo(neckX - 2, neckY);
    g.lineTo(neckX + scarfTrail * 0.55, neckY + 4 + scarfWave * 0.4);
    g.lineTo(neckX + scarfTrail, neckY + 7 + scarfWave);
    g.lineTo(neckX + scarfTrail + 2, neckY + 11 + scarfWave);
    g.lineTo(neckX + scarfTrail * 0.5, neckY + 8 + scarfWave * 0.4);
    g.lineTo(neckX - 1, neckY + 4);
    g.closePath();
    g.fill();

    g.lineStyle(1, scarfHi, 0.45);
    g.lineBetween(neckX - 2, neckY + 0.5, neckX + scarfTrail * 0.85, neckY + 6 + scarfWave * 0.85);

    // --- 3. Legs & Boots ---
    const hipY = 52 + strideBob * 0.4 + seatDrop;
    if (this.isSeated) {
      // Seated knees & dangling boots
      g.fillStyle(0x101120, 1);
      g.fillRoundedRect(cx + 1, hipY - 2, 11, 5, 2);
      g.fillRoundedRect(cx + 8, hipY + 1, 5, 13, 2);
      g.fillStyle(0x181a2e, 1);
      g.fillRoundedRect(cx + 2, hipY, 11, 5, 2);
      g.fillRoundedRect(cx + 10, hipY + 3, 5, 13, 2);
      // Boots
      g.fillRoundedRect(cx + 10, hipY + 14, 7, 4, 1.5);
    } else {
      const swing = (!reducedMotion && moving) ? Math.sin(this.walkPhase) * 7.5 : 0;
      const liftBack = (!reducedMotion && moving) ? Math.max(0, -Math.cos(this.walkPhase)) * 3.5 : 0;
      const liftFront = (!reducedMotion && moving) ? Math.max(0, Math.cos(this.walkPhase)) * 3.5 : 0;

      // Back leg
      this._drawLeg(g, cx - 2 - swing * 0.85, hipY, groundY - liftBack, 0x0f101d);
      // Front leg
      this._drawLeg(g, cx + 2 + swing, hipY, groundY - liftFront, 0x1a1c30);
    }

    // --- 4. Layered Rain Coat / Cloak ---
    const shoulderY = 31 + breath + strideBob + seatDrop;
    const hemY = this.isSeated ? 61 : 58 + strideBob * 0.5;
    const coatBackFlare = moving ? -3 - speedRatio * 3.5 : -1;
    const hemSway = reducedMotion ? 0 : Math.sin(this.time * 1.8) * 0.9;

    // Inner cloak shadow
    g.fillStyle(0x101222, 1);
    g.beginPath();
    g.moveTo(cx - 6 + lean * 0.6, shoulderY);
    g.lineTo(cx + 6 + lean * 0.8, shoulderY);
    g.lineTo(cx + 10 + lean * 0.3, hemY);
    g.lineTo(cx - 12 + coatBackFlare + hemSway, hemY + 1);
    g.closePath();
    g.fill();

    // Main outer coat silhouette
    g.fillStyle(0x1b1e34, 1);
    g.beginPath();
    g.moveTo(cx - 7 + lean * 0.6, shoulderY + 1);
    g.lineTo(cx + 7 + lean * 0.8, shoulderY + 1);
    g.lineTo(cx + 11 + lean * 0.25, hemY - 2);
    g.lineTo(cx + 3, hemY + 1);
    g.lineTo(cx - 10 + coatBackFlare * 0.7 + hemSway, hemY);
    g.closePath();
    g.fill();

    // Subtle coat fold & rim highlight (reacts softly to lantern warmth)
    const rimColor = this.warmthGlow > 0.2 ? 0xd9a86c : 0x5c6e94;
    const rimAlpha = 0.28 + this.warmthGlow * 0.32;
    g.lineStyle(1.3, rimColor, rimAlpha);
    g.lineBetween(cx - 7 + lean * 0.6, shoulderY + 2, cx - 10 + coatBackFlare * 0.7, hemY - 2);

    // Coat collar / scarf wrap around neck
    g.fillStyle(scarfColor, 1);
    g.fillRoundedRect(cx - 6 + lean * 0.7, shoulderY - 2, 13, 5, 2.5);
    g.fillStyle(scarfHi, 0.35);
    g.fillRect(cx - 4 + lean * 0.7, shoulderY - 1.5, 9, 1.5);

    // --- 5. Arm / Sleeve ---
    const armSwing = (!reducedMotion && moving && !this.isSeated)
      ? -Math.sin(this.walkPhase) * 3.2
      : 0;
    const armX = cx + 1 + lean * 0.7 + armSwing * 0.4;
    const armY = shoulderY + 4;
    g.fillStyle(0x232742, 1);
    g.beginPath();
    g.moveTo(armX - 3, armY);
    g.lineTo(armX + 3, armY);
    g.lineTo(armX + (this.isSeated ? 7 : 4 + armSwing), armY + (this.isSeated ? 11 : 14));
    g.lineTo(armX - 2 + armSwing * 0.4, armY + (this.isSeated ? 12 : 14));
    g.closePath();
    g.fill();

    // Small hand hint
    g.fillStyle(0x8b7e78, 0.75);
    g.fillCircle(
      armX + (this.isSeated ? 5.5 : 1.8 + armSwing * 0.7),
      armY + (this.isSeated ? 12 : 15),
      2.1
    );

    // --- 6. Sculpted Side-View Hood & Head ---
    const headX = cx + lean + calmTilt * 0.4;
    const headY = 19 + breath * 0.7 + strideBob + seatDrop + calmTilt * 0.6;

    // Outer hood silhouette
    g.fillStyle(0x171a2e, 1);
    g.fillCircle(headX - 0.5, headY, 10.5);
    // Hood peak at back
    g.fillTriangle(
      headX - 10, headY + 2,
      headX - 1, headY - 10,
      headX - 13, headY - 5
    );
    // Hood brim extending forward slightly
    g.fillTriangle(
      headX + 2, headY - 10,
      headX + 11.5, headY - 3,
      headX + 4, headY + 3
    );

    // Shadowed hood opening & gentle side profile
    g.fillStyle(0x0b0d18, 1);
    g.fillEllipse(headX + 4, headY + 0.5, 9, 12);

    // Subtle soft face profile inside hood (nose/chin silhouette + tiny catchlight)
    g.fillStyle(0x2a2d40, 0.85);
    g.fillCircle(headX + 4.5, headY + 1, 3.6);
    g.fillStyle(0xb9c5de, 0.55);
    g.fillCircle(headX + 6.5, headY - 0.5, 1.0);

    // Hood rim highlight
    g.lineStyle(1.3, rimColor, rimAlpha + 0.1);
    g.beginPath();
    g.arc(headX - 0.5, headY, 10, Math.PI * 1.05, Math.PI * 1.78, false);
    g.strokePath();

    // Stamp frame into RenderTexture
    this.rt.clear();
    this.rt.draw(g, 0, 0);
  }

  _drawLeg(g, footX, hipY, footY, color) {
    const midX = (WIDTH / 2 + footX) * 0.5 + 1;
    const midY = (hipY + footY) * 0.5;
    g.lineStyle(4.2, color, 1);
    g.beginPath();
    g.moveTo(WIDTH / 2, hipY);
    g.lineTo(midX, midY);
    g.lineTo(footX, footY - 2);
    g.strokePath();

    // Boot
    g.fillStyle(color, 1);
    g.fillRoundedRect(footX - 2, footY - 4, 7, 4, 1.5);
  }

  destroy() {
    this._gfx.destroy();
    this.rt.destroy();
  }
}

export { ACCEL, MAX_SPEED, DRAG, WIDTH, HEIGHT };
