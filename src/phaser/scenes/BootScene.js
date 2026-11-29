/**
 * BootScene.js — Minimal boot: nothing to preload since all art is procedural.
 * Transitions straight to TitleScene.
 */
import Phaser from 'phaser';

export default class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  create() {
    // No external assets to load — everything is drawn in code.
    this.scene.start('TitleScene');
  }
}
