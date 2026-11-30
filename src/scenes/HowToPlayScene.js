import * as Phaser from 'phaser';
import { CONFIG } from '../config.js';
import ButtonList from '../ui/ButtonList.js';
import { title, text } from '../ui/ui.js';

const RULES = [
  'One raider crosses the midline and must keep chanting',
  '"KABADDI KABADDI…" (hold SPACE) while in the other half.',
  'Touch defenders and get back across the midline:',
  '+1 for every defender touched — they go out.',
  'Cross the bonus line with 6–7 defenders on court: +1 bonus.',
  'Defenders stop the raider before the midline: tackle +1',
  '(super tackle +2 when they have 3 or fewer players).',
  'Raider is out for: letting go of SPACE, running out of breath,',
  'the 30 s raid clock, or stepping outside the court.',
  'Every point brings one out teammate back (first out, first back).',
  'Whole team out = ALL OUT: +2 and all 7 return.',
  'Two empty raids in a row → the next one is DO OR DIE.',
];
const CONTROLS = [
  'RAIDING',
  'Move: WASD / arrows   Chant: hold SPACE',
  'Lunge / toe touch: SHIFT   Struggle: mash toward the midline',
  '',
  'DEFENDING',
  'Move: WASD / arrows   Switch defender: Q / TAB',
  'Grab: J (press right as the raider comes in = PERFECT)',
  'Chain with a teammate: K   Struggle: mash away from the midline',
  '',
  'LOCAL 2-PLAYER',
  'P1: WASD · SPACE chant · SHIFT lunge · J grab · K chain · Q switch',
  'P2: arrows · Num0 chant · Num1 lunge/grab · Num2 chain · Num3 switch',
  '',
  'ESC = pause · touch screens get on-screen buttons',
];

export default class HowToPlayScene extends Phaser.Scene {
  constructor() {
    super('HowToPlayScene');
  }

  create() {
    const H = CONFIG.HOW_TO;
    title(this, CONFIG.GAME_W / 2, H.titleY, 'HOW TO PLAY', CONFIG.UI.headFont);
    const style = (color) => ({ fontFamily: CONFIG.FONT, fontSize: CONFIG.UI.smallFont, color, lineSpacing: H.lineSpacing });
    this.add.text(H.rulesX, H.textY, RULES.join('\n'), style(CONFIG.UI.text));
    this.add.text(H.controlsX, H.textY, CONTROLS.join('\n'), style(CONFIG.UI.accent));
    this.example();
    new ButtonList(this, [{ label: 'BACK', onSelect: () => this.scene.start('MenuScene') }], { x: CONFIG.GAME_W / 2, y: H.backY });
    this.input.keyboard.once('keydown-ESC', () => this.scene.start('MenuScene'));
  }

  // Short looping example: raider crosses, tags a defender, gets back → +1.
  example() {
    const H = CONFIG.HOW_TO;
    const { x, y, w, h } = H.demo;
    const g = this.add.graphics();
    g.fillStyle(CONFIG.COURT_COLOR, 1).fillRect(x, y, w, h);
    g.lineStyle(2, CONFIG.LINE_COLOR, 1).strokeRect(x, y, w, h).lineBetween(x + w / 2, y, x + w / 2, y + h);
    const r = H.demoR;
    const def = this.add.circle(x + w * 0.8, y + h * 0.35, r, 0x2e6fb7);
    const raider = this.add.circle(x + w * 0.35, y + h / 2, r, 0xf28c28);
    const plus = text(this, def.x, def.y - 2 * r, '+1', CONFIG.UI.bodyFont, CONFIG.UI.good, true).setAlpha(0);
    const loop = () => {
      raider.setPosition(x + w * 0.35, y + h / 2);
      def.setAlpha(1);
      plus.setAlpha(0);
      this.tweens.chain({
        targets: raider,
        tweens: [
          { x: def.x - 2 * r, y: def.y, duration: CONFIG.HOW_TO.demoMs },
          { x: x + w * 0.35, y: y + h / 2, duration: 900, onStart: () => def.setAlpha(0.5) },
          { duration: 10, onComplete: () => this.tweens.add({ targets: plus, alpha: 1, y: plus.y - 10, duration: 400, yoyo: true }) },
          { delay: CONFIG.HOW_TO.demoMs, duration: 10 },
        ],
        onComplete: loop,
      });
    };
    loop();
  }
}
