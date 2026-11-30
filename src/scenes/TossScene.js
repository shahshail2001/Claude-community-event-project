import * as Phaser from 'phaser';
import { CONFIG } from '../config.js';
import { getTeam } from '../data/teams.js';
import ButtonList from '../ui/ButtonList.js';
import { title, text } from '../ui/ui.js';

// Animated coin toss (§6.2). Winner chooses: raid first OR court side. AI winner always raids first.
export default class TossScene extends Phaser.Scene {
  constructor() {
    super('TossScene');
  }

  init(setup) {
    this.setup = setup;
  }

  create() {
    const cx = CONFIG.GAME_W / 2;
    const T = CONFIG.TOSS;
    this.human = getTeam(this.setup.humanTeamId);
    this.ai = getTeam(this.setup.aiTeamId);
    const twoP = this.setup.mode === 'twoPlayer';
    title(this, cx, CONFIG.LAYOUT.titleY - 50, 'THE TOSS', CONFIG.UI.headFont);
    text(this, cx, CONFIG.LAYOUT.titleY, `${this.human.name}  vs  ${this.ai.name}`, CONFIG.UI.bodyFont);

    this.coin = this.add.circle(cx, T.coinY, CONFIG.COIN_R, 0xd4a017).setStrokeStyle(6, 0x8a6a10);
    this.face = text(this, cx, T.coinY, '?', CONFIG.UI.titleFont, '#3a2a00', true);
    this.prompt = text(this, cx, T.resultY - 40, `${twoP ? 'Player 1' : 'You'}: call it!`, CONFIG.UI.headFont, CONFIG.UI.accent, true);
    this.callBtns = new ButtonList(this, [
      { label: 'HEADS', onSelect: () => this.flip('H') },
      { label: 'TAILS', onSelect: () => this.flip('T') },
    ], { x: cx, y: T.callY, horizontal: true });
  }

  flip(call) {
    this.callBtns.destroy();
    this.prompt.setText(`Called ${call === 'H' ? 'HEADS' : 'TAILS'}…`);
    const result = Math.random() < 0.5 ? 'H' : 'T';
    const spinMs = CONFIG.COIN_FLIP_MS / CONFIG.COIN_SPINS;
    this.tweens.add({
      targets: [this.coin, this.face], scaleX: 0, duration: spinMs / 2, yoyo: true, repeat: CONFIG.COIN_SPINS - 1,
      onYoyo: () => this.face.setText(this.face.text === 'H' ? 'T' : 'H'),
      onComplete: () => { this.face.setText(result); this.coin.setScale(1); this.face.setScale(1); this.decide(call === result); },
    });
  }

  decide(humanWon) {
    const cx = CONFIG.GAME_W / 2;
    const T = CONFIG.TOSS;
    const twoP = this.setup.mode === 'twoPlayer';
    const winner = humanWon ? this.human : this.ai;
    const go = (humanSide, firstRaidingTeamId) => this.scene.start('MatchScene', { ...this.setup, humanSide, firstRaidingTeamId });

    if (!humanWon && !twoP) {
      this.prompt.setText(`${this.ai.name} won the toss and will raid first`);
      new ButtonList(this, [{ label: 'CONTINUE', onSelect: () => go('left', this.ai.id) }], { x: cx, y: T.choiceY });
      return;
    }
    this.prompt.setText(`${twoP ? winner.name : 'You'} won the toss!`);
    const winnerIsHuman = winner === this.human;
    const choice = new ButtonList(this, [
      { label: 'RAID FIRST', onSelect: () => go('left', winner.id) },
      { label: 'CHOOSE SIDE', onSelect: () => { choice.destroy(); this.chooseSide(winnerIsHuman, go); } },
    ], { x: cx, y: T.choiceY, horizontal: true });
  }

  // Winner picks the court side; the other team then raids first.
  chooseSide(winnerIsHuman, go) {
    const cx = CONFIG.GAME_W / 2;
    const loserId = winnerIsHuman ? this.ai.id : this.human.id;
    const side = (s) => (winnerIsHuman ? s : (s === 'left' ? 'right' : 'left'));
    this.prompt.setText('Which side of the court?');
    new ButtonList(this, [
      { label: 'LEFT SIDE', onSelect: () => go(side('left'), loserId) },
      { label: 'RIGHT SIDE', onSelect: () => go(side('right'), loserId) },
    ], { x: cx, y: CONFIG.TOSS.choiceY, horizontal: true });
  }
}
