import * as Phaser from 'phaser';
import { CONFIG } from '../config.js';
import ButtonList from '../ui/ButtonList.js';
import { title, text } from '../ui/ui.js';
import { drawStatsTable } from '../ui/StatsTable.js';
import { halfTimeTips } from '../systems/Coach.js';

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

  // First-half stats (Step 10) + 3 coach tips picked from them (Step 14, offline).
  body(data, cx) {
    const T = CONFIG.TIPS;
    let y = drawStatsTable(this, data.stats.halves[1], data.teams, data.stats.top) + T.gap;
    const ai = data.teams.find((t) => t.id !== data.humanTeamId).id;
    const who = data.twoPlayer ? `COACH TIPS — ${data.teams.find((t) => t.id === data.humanTeamId).name} (Player 1)` : 'COACH TIPS';
    text(this, cx, y, who, CONFIG.UI.bodyFont, CONFIG.UI.accent, true);
    for (const tip of halfTimeTips(data.stats, data.humanTeamId, ai)) {
      y += T.lineH;
      text(this, cx, y, `• ${tip}`, T.font, CONFIG.UI.text).setWordWrapWidth(T.width);
    }
  }
}
