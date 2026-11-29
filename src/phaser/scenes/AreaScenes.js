/**
 * AreaScenes.js — Atmospheric playable scenes for Market, School, River, and Garden
 * so area jumping (?debug=1), Continue restoration, area recaps, choices, and
 * saving across areas all run cleanly end-to-end.
 *
 * Never reveal that the child is the traveller before the Garden.
 */
import Phaser from 'phaser';
import Traveller from '../entities/Traveller';
import Interactable from '../entities/Interactable';
import { createControls } from '../systems/controls';
import { createParallax } from '../systems/parallax';
import { drawGradientRect, drawBuilding, drawStar } from '../utils/draw';
import { areaDialogues } from '../../content/dialogue';
import { getAreaById } from '../../content/areas';
import bus from '../../bus';
import store from '../../store';

const WORLD_WIDTH = 2560;
const WORLD_HEIGHT = 720;
const GROUND_Y = 580;

const AREA_THEMES = {
  school: {
    skyTop: 0x0f1a16,
    skyBot: 0x1d332a,
    ground: 0x1c2824,
    edge: 0x4b7060,
    glow: 0x8fbc8f,
    nextArea: 'river',
    prevArea: 'city',
    dialogueKey: 'desk',
    interactX: 1280,
  },
  river: {
    skyTop: 0x0b1720,
    skyBot: 0x1a3644,
    ground: 0x16252c,
    edge: 0x4fd1c5,
    glow: 0x4fd1c5,
    nextArea: 'garden',
    prevArea: 'school',
    dialogueKey: 'pier',
    interactX: 1280,
  },
  garden: {
    skyTop: 0x1d1a10,
    skyBot: 0x4d3f1d,
    ground: 0x282418,
    edge: 0xecc94b,
    glow: 0xecc94b,
    nextArea: null,
    prevArea: 'river',
    dialogueKey: 'pedestal',
    interactX: 1280,
  },
};

function makeAreaScene(sceneKey, areaId) {
  return class extends Phaser.Scene {
    constructor() {
      super({ key: sceneKey });
    }

    create() {
      const theme = AREA_THEMES[areaId];
      const meta = getAreaById(areaId);
      this._transitioning = false;

      bus.emit('scene:active', { sceneKey, area: areaId });
      this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

      this.parallax = createParallax(this, {
        far: (g, w, h) => {
          drawGradientRect(g, 0, 0, w, h, theme.skyTop, theme.skyBot, 48);
          for (let i = 0; i < 70; i++) {
            drawStar(
              g,
              Phaser.Math.Between(0, w),
              Phaser.Math.Between(0, h * 0.55),
              Phaser.Math.FloatBetween(0.6, 2),
              0xfff8e8,
              Phaser.Math.FloatBetween(0.1, 0.4)
            );
          }
        },
        mid: (g, w, h) => {
          const baseY = h * 0.68;
          let bx = -20;
          while (bx < w) {
            const bw = Phaser.Math.Between(55, 110);
            const bh = Phaser.Math.Between(70, 190);
            drawBuilding(g, bx, baseY, bw, bh, theme.skyTop);
            bx += bw + Phaser.Math.Between(12, 36);
          }
        },
        near: (g, w, h) => {
          g.fillStyle(theme.ground, 0.55);
          for (let x = 140; x < w; x += 280) {
            g.fillRect(x, 120, 10, h * 0.6);
          }
        },
      }, WORLD_WIDTH);

      const ground = this.add.graphics();
      ground.setDepth(0);
      ground.fillStyle(theme.ground, 1);
      ground.fillRect(0, GROUND_Y, WORLD_WIDTH, WORLD_HEIGHT - GROUND_Y);
      ground.lineStyle(2, theme.edge, 0.8);
      ground.lineBetween(0, GROUND_Y, WORLD_WIDTH, GROUND_Y);

      const savedArea = store.state.area;
      const startX = savedArea === areaId && typeof store.state.position?.x === 'number'
        ? Phaser.Math.Clamp(store.state.position.x, 60, WORLD_WIDTH - 60)
        : 400;
      this.traveller = new Traveller(this, startX, GROUND_Y);
      this.controls = createControls(this);

      this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
      this.cameras.main.startFollow(this.traveller.rt, true, 0.08, 0.08);
      this.cameras.main.setDeadzone(100, 50);

      this.interactables = [];

      // Return doorway on the left
      const goBack = () => {
        if (this._transitioning) return;
        this._transitioning = true;
        const prevMeta = getAreaById(theme.prevArea);
        this.cameras.main.fadeOut(450, 10, 10, 15);
        this.cameras.main.once('camerafadeoutcomplete', () => {
          store.state.position = { x: prevMeta.spawnX || 400, y: GROUND_Y };
          this.scene.start(prevMeta.sceneKey);
        });
      };

      this.interactables.push(new Interactable(this, 160, GROUND_Y - 10, {
        label: 'Return Sign',
        glowColor: theme.glow,
        promptText: '[E] / [W] Return',
        draw: (g) => {
          g.fillStyle(0x2a2a38, 1);
          g.fillRect(-3, -64, 6, 64);
          g.fillRect(-28, -56, 56, 18);
        },
        onInteract: goBack,
        onUp: goBack,
      }));

      // Main focal point in the area
      const dialogueNode = areaDialogues[areaId][theme.dialogueKey];
      this.interactables.push(new Interactable(this, theme.interactX, GROUND_Y - 10, {
        label: meta.name,
        glowColor: theme.glow,
        draw: (g) => {
          g.fillStyle(theme.edge, 0.9);
          g.fillRoundedRect(-22, -48, 44, 48, 6);
          g.fillStyle(theme.glow, 0.35);
          g.fillCircle(0, -24, 10);
        },
        onInteract: () => {
          bus.emit('dialogue:show', dialogueNode);
        },
      }));

      // Forward doorway if there is a next area
      if (theme.nextArea) {
        const goNext = () => {
          if (this._transitioning) return;
          this._transitioning = true;
          const nextMeta = getAreaById(theme.nextArea);
          this.cameras.main.fadeOut(450, 10, 10, 15);
          this.cameras.main.once('camerafadeoutcomplete', () => {
            store.state.position = { x: 400, y: GROUND_Y };
            this.scene.start(nextMeta.sceneKey);
          });
        };

        this.interactables.push(new Interactable(this, WORLD_WIDTH - 180, GROUND_Y - 10, {
          label: 'Path Forward',
          glowColor: theme.glow,
          promptText: '[E] / [W] Onward',
          draw: (g) => {
            g.fillStyle(0x1f2230, 1);
            g.fillRect(-30, -110, 60, 110);
            g.fillStyle(theme.glow, 0.18);
            g.fillRoundedRect(-18, -90, 36, 90, { tl: 18, tr: 18, bl: 0, br: 0 });
          },
          onInteract: goNext,
          onUp: goNext,
        }));
      }

      this._onUiFocus = (focused) => {
        if (!this.scene || !this.scene.isActive()) return;
        if (focused) {
          this.traveller.halt();
          this.physics.world.pause();
          this.tweens.pauseAll();
          this.time.paused = true;
        } else {
          this.physics.world.resume();
          this.tweens.resumeAll();
          this.time.paused = false;
        }
      };

      this._onRestart = () => {
        if (this._transitioning) return;
        this._transitioning = true;
        store.reset(true);
        this.scene.start('TitleScene');
      };

      this._onDebugJump = ({ areaId: targetId }) => {
        if (this._transitioning) return;
        this._transitioning = true;
        const targetMeta = getAreaById(targetId);
        store.state.position = { x: targetMeta.spawnX || 400, y: GROUND_Y };
        this.scene.start(targetMeta.sceneKey);
      };

      bus.on('ui:focus', this._onUiFocus);
      bus.on('game:restart', this._onRestart);
      bus.on('debug:jump-area', this._onDebugJump);

      this.events.once('shutdown', () => {
        bus.off('ui:focus', this._onUiFocus);
        bus.off('game:restart', this._onRestart);
        bus.off('debug:jump-area', this._onDebugJump);
        if (this.physics?.world) this.physics.world.resume();
        if (this.tweens) this.tweens.resumeAll();
        if (this.time) this.time.paused = false;
      });

      bus.emit('area:entered', { area: areaId, x: this.traveller.x, y: GROUND_Y });
      this.cameras.main.fadeIn(700, 10, 10, 15);
    }

    update(time, delta) {
      if (this.controls.isBlocked || this._transitioning) {
        this.traveller.halt();
        return;
      }

      const dt = delta / 1000;
      this.traveller.update(dt, this.controls);
      store.state.position.x = Math.round(this.traveller.x);
      store.state.position.y = GROUND_Y;

      for (const obj of this.interactables) {
        obj.update(this.traveller.x);
      }

      if (this.controls.justInteract()) {
        for (const obj of this.interactables) {
          if (obj.tryInteract()) break;
        }
      }

      if (this.controls.justUp()) {
        for (const obj of this.interactables) {
          if (obj.tryUp()) break;
        }
      }
    }
  };
}

export const SchoolScene = makeAreaScene('SchoolScene', 'school');
export const RiverScene = makeAreaScene('RiverScene', 'river');
export const GardenScene = makeAreaScene('GardenScene', 'garden');
