import * as Phaser from 'phaser';
import { CONFIG } from '../config.js';

// Runs in parallel over MatchScene and only reads its state (§13).
export default class HUDScene extends Phaser.Scene {
  constructor() {
    super('HUDScene');
  }

  init(data) {
    this.match = data.match;
  }

  create() {
    this.breathBar = this.add.graphics().setDepth(CONFIG.DEPTH_HUD);
    this.bubble = this.add.text(0, 0, CONFIG.BUBBLE_TEXT, {
      fontFamily: 'Arial',
      fontStyle: 'bold',
      fontSize: CONFIG.BUBBLE_FONT_SIZE,
      color: CONFIG.BUBBLE_COLOR,
      backgroundColor: CONFIG.BUBBLE_BG,
      padding: CONFIG.BUBBLE_PAD,
    }).setOrigin(0.5, 1).setDepth(CONFIG.DEPTH_HUD).setVisible(false);

    this.raidClock = this.add.text(0, CONFIG.RAID_CLOCK_Y, '', {
      fontFamily: 'Arial', fontStyle: 'bold', fontSize: CONFIG.RAID_CLOCK_SIZE,
    }).setOrigin(0.5).setDepth(CONFIG.DEPTH_HUD);
  }

  update(time) {
    this.drawBreath(time);
    this.drawRaidClock();
  }

  // Raid clock (30 → 0) under the raiding team's half.
  drawRaidClock() {
    const raid = this.match.raid;
    if (!raid?.raider) { this.raidClock.setVisible(false); return; }
    const s = Math.ceil(raid.clockS);
    const dir = raid.raider.ownSide === 'left' ? -1 : 1;
    this.raidClock.setVisible(true)
      .setX(CONFIG.GAME_W / 2 + dir * CONFIG.RAID_CLOCK_DX)
      .setText(`RAID ${s}`)
      .setColor(s <= CONFIG.RAID_CLOCK_WARN_S ? CONFIG.RAID_CLOCK_WARN_COLOR : CONFIG.RAID_CLOCK_COLOR);
  }

  drawBreath(time) {
    const g = this.breathBar;
    g.clear();
    const raider = this.match.humanRaider?.();
    if (!raider) {
      this.bubble.setVisible(false);
      return;
    }

    const { BREATH_BAR_W: w, BREATH_BAR_H: h, BREATH_COLORS: col } = CONFIG;
    const x = raider.x - w / 2;
    const y = raider.y - CONFIG.BREATH_BAR_OFFSET;
    const b = raider.breath;
    const low = b < CONFIG.BREATH_RED;
    const color = b >= CONFIG.BREATH_YELLOW ? col.green : low ? col.red : col.yellow;
    const pulse = low ? CONFIG.BREATH_PULSE_MIN + (1 - CONFIG.BREATH_PULSE_MIN) * Math.abs(Math.sin(time / 1000 * Math.PI * CONFIG.BREATH_PULSE_HZ)) : 1;

    g.fillStyle(col.back, 0.6);
    g.fillRect(x - 1, y - 1, w + 2, h + 2);
    g.fillStyle(color, pulse);
    g.fillRect(x, y, w * b, h);

    const showBubble = raider.chanting;
    this.bubble.setVisible(showBubble);
    if (showBubble) {
      const shake = low ? CONFIG.BUBBLE_SHAKE_PX : 0;
      this.bubble.setPosition(
        raider.x + Phaser.Math.Between(-shake, shake),
        raider.y - CONFIG.BUBBLE_OFFSET + Phaser.Math.Between(-shake, shake),
      );
    }
  }
}
