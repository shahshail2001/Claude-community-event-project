import * as Phaser from 'phaser';
import { CONFIG } from '../config.js';
import { TEAMS } from '../data/teams.js';
import ButtonList from '../ui/ButtonList.js';
import { title, text } from '../ui/ui.js';

const DIFFS = ['easy', 'medium', 'hard'];

// Pick your team + opponent + difficulty (§12.3). ↑/↓ choose a row, ←/→ change it, ENTER = start.
export default class TeamSelectScene extends Phaser.Scene {
  constructor() {
    super('TeamSelectScene');
  }

  init(data) {
    this.mode = data.mode ?? 'quick';
    this.pick = { mine: 0, opp: 1, diff: DIFFS.indexOf(CONFIG.DEFAULT_DIFFICULTY) };
    this.row = 0;
  }

  rowLabels() {
    if (this.mode === 'twoPlayer') return ['PLAYER 1 TEAM', 'PLAYER 2 TEAM', null];
    if (this.mode === 'practice') return ['YOUR RAIDERS', 'DEFENDING TEAM', 'DIFFICULTY'];
    return ['YOUR TEAM', 'OPPONENT', 'DIFFICULTY'];
  }

  create() {
    const T = CONFIG.TEAM_SELECT;
    const cx = CONFIG.GAME_W / 2;
    title(this, cx, CONFIG.LAYOUT.titleY - 50, 'CHOOSE TEAMS', CONFIG.UI.headFont);
    this.rows = [];
    const labels = this.rowLabels();
    const makeChips = (rowIdx, items) => {
      const step = T.chipW + T.chipGap;
      const x0 = cx - (step * (items.length - 1)) / 2;
      const label = text(this, cx, T.rowY[rowIdx] + T.labelDy, labels[rowIdx], CONFIG.UI.bodyFont, CONFIG.UI.dim, true);
      const name = text(this, cx, T.rowY[rowIdx] + T.nameDy, '', CONFIG.UI.bodyFont);
      const chips = items.map((it, i) => {
        const r = this.add.rectangle(x0 + i * step, T.rowY[rowIdx], T.chipW, T.chipH, it.color)
          .setInteractive({ useHandCursor: true });
        const t = text(this, r.x, r.y, it.short, CONFIG.UI.btnFont, it.textColor, true);
        r.on('pointerdown', () => { this.row = rowIdx; this.choose(rowIdx, i); });
        return { r, t };
      });
      this.rows.push({ chips, label, name, items });
    };
    const teamItems = TEAMS.map((t) => ({ short: t.short, name: t.name, color: parseInt(t.color.slice(1), 16), textColor: t.textColor }));
    makeChips(0, teamItems);
    makeChips(1, teamItems);
    if (labels[2]) {
      makeChips(2, DIFFS.map((d) => ({ short: d.toUpperCase(), name: '', color: CONFIG.UI.btnColor, textColor: CONFIG.UI.text })));
    }

    this.startBtn = new ButtonList(this, [
      { label: 'START', onSelect: () => this.start() },
      { label: 'BACK', onSelect: () => this.scene.start('MenuScene') },
    ], { x: cx, y: T.startY, horizontal: true, keys: false });

    const kb = this.input.keyboard;
    kb.on('keydown-UP', () => this.moveRow(-1));
    kb.on('keydown-DOWN', () => this.moveRow(1));
    kb.on('keydown-LEFT', () => this.step(-1));
    kb.on('keydown-RIGHT', () => this.step(1));
    kb.on('keydown-ENTER', () => (this.row === this.rows.length && this.startBtn.focus === 1 ? this.scene.start('MenuScene') : this.start()));
    kb.on('keydown-ESC', () => this.scene.start('MenuScene'));
    this.refresh();
  }

  moveRow(d) {
    this.row = Math.max(0, Math.min(this.rows.length, this.row + d));
    this.refresh();
  }

  key(rowIdx) {
    return ['mine', 'opp', 'diff'][rowIdx];
  }

  step(d) {
    if (this.row >= this.rows.length) {
      this.startBtn.setFocus(d > 0 ? 1 : 0);
      return;
    }
    const n = this.rows[this.row].items.length;
    let i = this.pick[this.key(this.row)];
    do { i = (i + d + n) % n; } while (this.row < 2 && this.clashes(this.row, i));
    this.choose(this.row, i);
  }

  clashes(rowIdx, i) {
    return rowIdx === 0 ? i === this.pick.opp : rowIdx === 1 ? i === this.pick.mine : false;
  }

  choose(rowIdx, i) {
    if (this.clashes(rowIdx, i)) return;
    this.pick[this.key(rowIdx)] = i;
    this.refresh();
  }

  refresh() {
    this.rows.forEach((row, ri) => {
      const sel = this.pick[this.key(ri)];
      row.chips.forEach(({ r }, i) => {
        const on = i === sel;
        r.setStrokeStyle(on ? 4 : 1, on ? 0xffffff : 0x000000, 1).setScale(on ? 1.08 : 1).setAlpha(this.clashes(ri, i) ? 0.3 : 1);
      });
      row.label.setColor(ri === this.row ? CONFIG.UI.accent : CONFIG.UI.dim);
      row.name.setText(ri < 2 ? TEAMS[sel].name : '');
    });
    this.startBtn.setFocus(this.row === this.rows.length ? this.startBtn.focus : 0);
  }

  start() {
    const setup = {
      mode: this.mode,
      humanTeamId: TEAMS[this.pick.mine].id,
      aiTeamId: TEAMS[this.pick.opp].id,
      difficulty: DIFFS[this.pick.diff] ?? CONFIG.DEFAULT_DIFFICULTY,
    };
    if (this.mode === 'practice') this.scene.start('MatchScene', { ...setup, humanSide: 'left', firstRaidingTeamId: setup.humanTeamId });
    else this.scene.start('TossScene', setup);
  }
}
