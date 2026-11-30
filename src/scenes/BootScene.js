import * as Phaser from 'phaser';
import { CONFIG, courtGeometry } from '../config.js';
import { title, loadSettings } from '../ui/ui.js';
import { loadPlayerSprites, makeTextures } from '../ui/Art.js';
import Audio from '../systems/Audio.js';

// Loading bar while the generated SVG sprites + canvas textures + bundled font get ready, then the menu.
export default class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  create() {
    const cx = CONFIG.GAME_W / 2;
    const cy = CONFIG.GAME_H / 2;
    const L = CONFIG.LAYOUT;
    const w = L.bootBarW;
    const y = cy + L.bootBarDy;
    title(this, cx, cy + L.bootTitleDy, 'KABADDI!');
    this.add.rectangle(cx, y, w + 6, L.bootBarH + 8).setStrokeStyle(2, CONFIG.UI.stroke);
    this.bar = this.add.rectangle(cx - w / 2, y, w, L.bootBarH, CONFIG.UI.stroke).setOrigin(0, 0.5).setScale(0, 1);
    loadSettings(this.registry);
    Audio.bind(this.game);
    makeTextures(this.textures, courtGeometry());
    const sprites = loadPlayerSprites(this.textures, (v) => this.bar.setScale(v * 0.9, 1));
    // Wait (briefly) for the bundled font so menu text uses it.
    const fonts = document.fonts
      ? Promise.all(['400', '700'].map((wt) => document.fonts.load(`${wt} 24px "Baloo 2"`)))
      : Promise.resolve();
    const timeout = new Promise((r) => setTimeout(r, CONFIG.FONT_WAIT_MS));
    Promise.race([Promise.all([fonts, sprites]), timeout]).catch(() => {}).then(() => {
      this.tweens.add({ targets: this.bar, scaleX: 1, duration: CONFIG.BOOT_MS / 3, onComplete: () => this.scene.start('MenuScene') });
    });
  }
}
