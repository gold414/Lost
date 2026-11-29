/**
 * config.js — Phaser.Game configuration.
 *
 * 1280×720 base, scales to fit the browser window (FIT mode).
 * Parent element is '#game-container' (rendered by App.jsx).
 */
import Phaser from 'phaser';
import BootScene from './scenes/BootScene';
import TitleScene from './scenes/TitleScene';
import WorldScene from './scenes/WorldScene';
import { SchoolScene, RiverScene, GardenScene } from './scenes/AreaScenes';

export function createGameConfig() {
  return {
    type: Phaser.AUTO,
    width: 1280,
    height: 720,
    parent: 'game-container',
    backgroundColor: '#0a0a0f',
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    physics: {
      default: 'arcade',
      arcade: {
        gravity: { y: 0 },
        debug: false,
      },
    },
    scene: [
      BootScene,
      TitleScene,
      WorldScene,
      SchoolScene,
      RiverScene,
      GardenScene,
    ],
    // Prevent Phaser from capturing keyboard when React panels are focused
    input: {
      keyboard: {
        capture: [],
      },
    },
  };
}
