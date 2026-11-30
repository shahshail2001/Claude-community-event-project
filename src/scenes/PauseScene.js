import * as Phaser from 'phaser';
import { CONFIG } from '../config.js';
import ButtonList from '../ui/ButtonList.js';
import { title, panel } from '../ui/ui.js';

// ESC during a match (§12.10). data: { onResume, onRestart, onQuit }
export default class PauseScene extends Phaser.Scene {
  constructor() {
    super('PauseScene');
  }

  create(data) {
    const cx = CONFIG.GAME_W / 2;
    const cy = CONFIG.GAME_H / 2;
    this.add.rectangle(cx, cy, CONFIG.GAME_W, CONFIG.GAME_H, 0x000000, 0.55);
    const P = CONFIG.PAUSE_PANEL;
    panel(this, cx, cy, P.w, P.h);
    title(this, cx, cy + P.titleDy, 'PAUSED', CONFIG.UI.headFont);
    const close = (fn) => { this.scene.stop(); fn?.(); };
    new ButtonList(this, [
      { label: 'RESUME', onSelect: () => close(data.onResume) },
      { label: 'RESTART', onSelect: () => close(data.onRestart) },
      { label: 'QUIT TO MENU', onSelect: () => close(data.onQuit) },
    ], { x: cx, y: cy + P.btnDy });
    this.input.keyboard.once('keydown-ESC', () => close(data.onResume));
  }
}
