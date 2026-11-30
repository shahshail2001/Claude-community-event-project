import * as Phaser from 'phaser';
import { CONFIG } from '../config.js';
import { title, loadSettings } from '../ui/ui.js';
import Audio from '../systems/Audio.js';

// Loading bar (no asset files: everything is drawn or generated), then the menu.
export default class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  create() {
    loadSettings(this.registry);
    Audio.bind(this.game);
    const cx = CONFIG.GAME_W / 2;
    const cy = CONFIG.GAME_H / 2;
    const L = CONFIG.LAYOUT;
    const w = L.bootBarW;
    const y = cy + L.bootBarDy;
    title(this, cx, cy + L.bootTitleDy, 'KABADDI!');
    this.add.rectangle(cx, y, w + 6, L.bootBarH + 8).setStrokeStyle(2, CONFIG.UI.stroke);
    const bar = this.add.rectangle(cx - w / 2, y, w, L.bootBarH, CONFIG.UI.stroke).setOrigin(0, 0.5).setScale(0, 1);
    this.tweens.add({
      targets: bar, scaleX: 1, duration: CONFIG.BOOT_MS,
      onComplete: () => this.scene.start('MenuScene'),
    });
  }
}
