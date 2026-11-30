import * as Phaser from 'phaser';
import { CONFIG } from '../config.js';

// Overlay popup shown after each raid. data: { title, subtitle, tone: 'good'|'bad'|'neutral', onClose }
export default class RaidResultScene extends Phaser.Scene {
  constructor() {
    super('RaidResultScene');
  }

  create(data) {
    const cx = CONFIG.GAME_W / 2;
    const y = CONFIG.POPUP_Y;
    this.add.rectangle(cx, y, CONFIG.POPUP_W, CONFIG.POPUP_H, CONFIG.POPUP_BG, CONFIG.POPUP_BG_ALPHA)
      .setStrokeStyle(CONFIG.THIN_LINE_WIDTH, CONFIG.LINE_COLOR);
    this.add.text(cx, y + CONFIG.POPUP_TITLE_DY, data.title, {
      fontFamily: CONFIG.FONT, fontStyle: 'bold', fontSize: CONFIG.POPUP_TITLE_SIZE,
      color: CONFIG.POPUP_COLORS[data.tone] ?? CONFIG.POPUP_COLORS.neutral,
    }).setOrigin(0.5);
    this.add.text(cx, y + CONFIG.POPUP_SUB_DY, data.subtitle ?? '', {
      fontFamily: CONFIG.FONT, fontSize: CONFIG.POPUP_SUB_SIZE, color: '#ffffff',
      align: 'center', wordWrap: { width: CONFIG.POPUP_W - CONFIG.POPUP_TEXT_PAD },
    }).setOrigin(0.5);

    this.time.delayedCall(CONFIG.RESULT_POPUP_MS, () => {
      this.scene.stop();
      data.onClose?.();
    });
  }
}
