import * as Phaser from 'phaser';
import { CONFIG } from '../config.js';
import ButtonList from '../ui/ButtonList.js';
import { title, text } from '../ui/ui.js';
import { drawStatsTable } from '../ui/StatsTable.js';

// Half time (§12.8). data: { teams: [{ name, short, score, color }], onContinue }
export default class HalfTimeScene extends Phaser.Scene {
  constructor() {
    super('HalfTimeScene');
  }

  create(data) {
    this.data_ = data;
    const cx = CONFIG.GAME_W / 2;
    const F = CONFIG.END_SCREENS;
    this.add.rectangle(cx, CONFIG.GAME_H / 2, CONFIG.GAME_W, CONFIG.GAME_H, CONFIG.UI.bg, 0.96);
    title(this, cx, F.titleY, 'HALF TIME');
    const [a, b] = data.teams;
    text(this, cx, F.scoreY, `${a.name}  ${a.score}  –  ${b.score}  ${b.name}`, CONFIG.UI.headFont, CONFIG.UI.text, true);
    this.body(data, cx);
    new ButtonList(this, [{
      label: 'SWITCH SIDES ▶',
      onSelect: () => { this.scene.stop(); data.onContinue(); },
    }], { x: cx, y: F.buttonsY });
  }

  // First-half stats (Step 10); coach tips are added in Step 14.
  body(data) {
    this.tableBottom = drawStatsTable(this, data.stats.halves[1], data.teams, data.stats.top);
  }
}
