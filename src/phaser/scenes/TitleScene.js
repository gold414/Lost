/**
 * TitleScene.js — Title screen with New Game button.
 * Continue button appears ONLY for a valid save, restores everything,
 * and shows a one-line area recap.
 * New Game asks confirmation before overwriting a valid save.
 *
 * W/S or ↑/↓ to select, E or Enter to confirm (or click).
 */
import Phaser from 'phaser';
import { drawGradientRect, drawStar } from '../utils/draw';
import { createControls } from '../systems/controls';
import { inspectSave, loadGame, hasSave, deleteSave } from '../../save';
import { getAreaById } from '../../content/areas';
import store from '../../store';
import bus from '../../bus';

export default class TitleScene extends Phaser.Scene {
  constructor() {
    super({ key: 'TitleScene' });
  }

  create() {
    const { width, height } = this.scale;
    this.controls = createControls(this);
    this.selectedIndex = 0;
    this._transitioning = false;

    bus.emit('scene:active', { sceneKey: 'TitleScene', area: 'title' });

    // --- Background: dark gradient sky with stars ---
    const bg = this.add.graphics();
    drawGradientRect(bg, 0, 0, width, height, 0x0a0a1a, 0x1a1a3a, 48);

    for (let i = 0; i < 60; i++) {
      drawStar(
        bg,
        Phaser.Math.Between(0, width),
        Phaser.Math.Between(0, height * 0.6),
        Phaser.Math.FloatBetween(0.5, 2),
        0xffffff,
        Phaser.Math.FloatBetween(0.2, 0.7)
      );
    }

    // Ground silhouette
    bg.fillStyle(0x0d0d1a, 1);
    bg.beginPath();
    bg.moveTo(0, height);
    bg.lineTo(0, height - 80);
    for (let x = 0; x <= width; x += 40) {
      bg.lineTo(x, height - 80 - Math.sin(x * 0.01) * 15 - Math.random() * 10);
    }
    bg.lineTo(width, height);
    bg.closePath();
    bg.fill();

    // --- Title text ---
    this.add.text(width / 2, height * 0.3, 'LOST', {
      fontFamily: 'Georgia',
      fontSize: '72px',
      color: '#c8d0e0',
      fontStyle: 'bold',
    }).setOrigin(0.5);

    this.add.text(width / 2, height * 0.3 + 60, 'A story about finding what you never knew you lost.', {
      fontFamily: 'Georgia',
      fontSize: '16px',
      color: '#8899aa',
      fontStyle: 'italic',
    }).setOrigin(0.5);

    // --- Menu items ---
    this.menuTexts = [];
    this._buildMenu();

    // Inspect save for corrupt/unavailable notices
    const saveStatus = inspectSave();
    if (saveStatus.status === 'corrupt') {
      bus.emit('save:corrupt', { reason: saveStatus.reason });
    }

    // Enter key as alternate confirm
    this.enterKey = this.input.keyboard.addKey(
      Phaser.Input.Keyboard.KeyCodes.ENTER
    );

    // Bus listeners for confirmation / debug actions
    this._onNewGameConfirmed = () => this._launchFreshGame();
    this._onSaveCleared = () => this._buildMenu();
    this._onDebugJump = ({ areaId }) => this._jumpToArea(areaId);

    bus.on('game:newgame-confirmed', this._onNewGameConfirmed);
    bus.on('save:cleared', this._onSaveCleared);
    bus.on('debug:jump-area', this._onDebugJump);

    this.events.once('shutdown', () => {
      bus.off('game:newgame-confirmed', this._onNewGameConfirmed);
      bus.off('save:cleared', this._onSaveCleared);
      bus.off('debug:jump-area', this._onDebugJump);
    });

    // Fade in
    this.cameras.main.fadeIn(800, 10, 10, 15);
  }

  _buildMenu() {
    const { width, height } = this.scale;

    for (const txt of this.menuTexts) {
      txt.destroy();
    }
    this.menuTexts = [];
    this.menuItems = [];

    // Continue — ONLY if a valid save exists
    if (hasSave()) {
      this.menuItems.push({
        label: 'Continue',
        action: () => this._continueGame(),
      });
    }

    // New Game — always shown
    this.menuItems.push({
      label: 'New Game',
      action: () => this._requestNewGame(),
    });

    this.selectedIndex = 0;

    this.menuTexts = this.menuItems.map((item, i) => {
      const txt = this.add.text(width / 2, height * 0.6 + i * 50, item.label, {
        fontFamily: 'Georgia',
        fontSize: '28px',
        color: '#667788',
      }).setOrigin(0.5);

      txt.setInteractive({ useHandCursor: true });
      txt.on('pointerover', () => {
        if (!this.controls.isBlocked) {
          this.selectedIndex = i;
          this._updateSelection();
        }
      });
      txt.on('pointerdown', () => {
        if (!this.controls.isBlocked) {
          this.selectedIndex = i;
          this._updateSelection();
          item.action();
        }
      });
      return txt;
    });

    this._updateSelection();
  }

  update() {
    if (this.controls.isBlocked || this._transitioning) return;

    if (this.controls.justUp()) {
      this.selectedIndex = Math.max(0, this.selectedIndex - 1);
      this._updateSelection();
    }
    if (this.controls.justDown()) {
      this.selectedIndex = Math.min(this.menuItems.length - 1, this.selectedIndex + 1);
      this._updateSelection();
    }
    if (this.controls.justInteract() || Phaser.Input.Keyboard.JustDown(this.enterKey)) {
      this.menuItems[this.selectedIndex].action();
    }
  }

  _updateSelection() {
    this.menuTexts.forEach((txt, i) => {
      if (i === this.selectedIndex) {
        txt.setColor('#e0e8f0');
        txt.setFontSize(32);
      } else {
        txt.setColor('#667788');
        txt.setFontSize(28);
      }
    });
  }

  _requestNewGame() {
    if (this._transitioning) return;
    if (hasSave()) {
      // Ask confirmation before overwriting an existing valid save
      bus.emit('confirm:newgame');
      return;
    }
    this._launchFreshGame();
  }

  _launchFreshGame() {
    if (this._transitioning) return;
    this._transitioning = true;
    deleteSave();
    store.reset(true);
    bus.emit('game:started');
    this.cameras.main.fadeOut(600, 10, 10, 15);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.start('WorldScene');
    });
  }

  _continueGame() {
    if (this._transitioning) return;
    const result = loadGame();
    if (!result.ok) {
      bus.emit('save:corrupt', { reason: result.reason });
      this._buildMenu();
      return;
    }

    this._transitioning = true;
    const areaMeta = getAreaById(result.data.area);
    bus.emit('game:started');
    bus.emit('area:recap', {
      areaId: areaMeta.id,
      recap: areaMeta.recap,
    });

    this.cameras.main.fadeOut(600, 10, 10, 15);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.start(areaMeta.sceneKey);
    });
  }

  _jumpToArea(areaId) {
    if (this._transitioning) return;
    this._transitioning = true;
    const areaMeta = getAreaById(areaId);
    store.state.area = areaMeta.id;
    store.state.position = { x: areaMeta.spawnX || 400, y: 580 };
    bus.emit('game:started');
    this.scene.start(areaMeta.sceneKey);
  }
}
