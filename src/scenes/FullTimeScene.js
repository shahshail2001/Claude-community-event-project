import * as Phaser from 'phaser';
import { CONFIG } from '../config.js';
import ButtonList from '../ui/ButtonList.js';
import { title, text } from '../ui/ui.js';
import { drawStatsTable } from '../ui/StatsTable.js';
import { matchReport } from '../systems/Coach.js';
import { confetti } from '../ui/Art.js';

// Full time (§12.9). data: { teams: [{ id, name, short, score, color }], winnerId, humanTeamId, setup, golden }
export default class FullTimeScene extends Phaser.Scene {
  constructor() {
    super('FullTimeScene');
  }

  create(data) {
    const cx = CONFIG.GAME_W / 2;
    const F = CONFIG.END_SCREENS;
    const [a, b] = data.teams;
    const winner = data.teams.find((t) => t.id === data.winnerId);
    const twoP = data.setup.mode === 'twoPlayer';
    const youWon = data.winnerId === data.humanTeamId;
    const banner = twoP ? `${winner.name.toUpperCase()} WIN!` : youWon ? 'YOU WIN!' : `${winner.name.toUpperCase()} WIN`;
    title(this, cx, F.titleY, banner, CONFIG.UI.titleFont, youWon || twoP ? CONFIG.UI.good : CONFIG.UI.bad);
    text(this, cx, F.scoreY, `${a.name}  ${a.score}  –  ${b.score}  ${b.name}`, CONFIG.UI.headFont, CONFIG.UI.text, true);
    if (data.golden) text(this, cx, F.scoreY + F.lineGap, `decided by Golden Raid (round ${data.golden})`, CONFIG.UI.bodyFont, CONFIG.UI.accent);
    this.body(data, cx);
    if (youWon || twoP) confetti(this);
    new ButtonList(this, [
      { label: 'PLAY AGAIN', onSelect: () => this.scene.start(data.setup.mode === 'practice' ? 'MatchScene' : 'TossScene', data.setup) },
      { label: 'MENU', onSelect: () => this.scene.start('MenuScene') },
    ], { x: cx, y: F.buttonsY, horizontal: true });
  }

  // Full-match stats (Step 10) + a template-filled match report (Step 14, offline).
  body(data, cx) {
    const R = CONFIG.REPORT;
    const y = drawStatsTable(this, data.stats.teams, data.teams, data.stats.top) + R.gap;
    const rep = matchReport(data.stats, data.teams, data.winnerId, data.golden);
    text(this, cx, y, rep.headline, R.headFont, CONFIG.UI.accent, true).setOrigin(0.5, 0);
    this.add.text(cx, y + R.bodyDy, rep.body, {
      fontFamily: CONFIG.FONT, fontSize: R.bodyFont, color: CONFIG.UI.text, align: 'center',
      wordWrap: { width: R.width }, lineSpacing: R.lineSpacing,
    }).setOrigin(0.5, 0);
  }
}
