import * as Phaser from 'phaser';
import { CONFIG } from '../config.js';
import { isSuperTackle } from '../systems/Rules.js';
import { RAID } from '../systems/RaidManager.js';
import TouchControls from '../systems/TouchControls.js';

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
      fontFamily: CONFIG.FONT,
      fontStyle: 'bold',
      fontSize: CONFIG.BUBBLE_FONT_SIZE,
      color: CONFIG.BUBBLE_COLOR,
      backgroundColor: CONFIG.BUBBLE_BG,
      padding: CONFIG.BUBBLE_PAD,
    }).setOrigin(0.5, 1).setDepth(CONFIG.DEPTH_HUD).setVisible(false);

    this.raidClock = this.add.text(0, CONFIG.RAID_CLOCK_Y, '', {
      fontFamily: CONFIG.FONT, fontStyle: 'bold', fontSize: CONFIG.RAID_CLOCK_SIZE,
    }).setOrigin(0.5).setDepth(CONFIG.DEPTH_HUD);

    const bold = (size, color = '#ffffff') => ({ fontFamily: CONFIG.FONT, fontStyle: 'bold', fontSize: size, color });
    const cx = CONFIG.GAME_W / 2;
    this.scoreText = this.add.text(cx, CONFIG.SCORE_Y, '', bold(CONFIG.SCORE_SIZE)).setOrigin(0.5).setDepth(CONFIG.DEPTH_HUD);
    this.halfText = this.add.text(CONFIG.HALF_TEXT_X, CONFIG.SCORE_Y, '', bold(CONFIG.CLOCK_SIZE, CONFIG.UI.accent)).setOrigin(0.5).setDepth(CONFIG.DEPTH_HUD);
    this.clockText = this.add.text(CONFIG.CLOCK_X, CONFIG.SCORE_Y, '', bold(CONFIG.CLOCK_SIZE)).setOrigin(0.5).setDepth(CONFIG.DEPTH_HUD);
    this.dots = this.add.graphics().setDepth(CONFIG.DEPTH_HUD);
    this.tug = this.add.graphics().setDepth(CONFIG.DEPTH_HUD);
    this.marker = this.add.graphics().setDepth(CONFIG.DEPTH_HUD);

    this.tagsText = this.add.text(cx, CONFIG.TAGS_Y, '', bold(CONFIG.TAGS_SIZE)).setOrigin(0.5).setDepth(CONFIG.DEPTH_HUD);
    this.banner = this.add.text(cx, CONFIG.BANNER_Y, '', bold(CONFIG.BANNER_SIZE))
      .setOrigin(0.5).setDepth(CONFIG.DEPTH_HUD).setStroke('#000000', 5);
    this.debugText = this.add.text(CONFIG.DEBUG_OVERLAY_X, CONFIG.DEBUG_OVERLAY_Y, '', {
      fontFamily: 'monospace', fontSize: CONFIG.DEBUG_OVERLAY_SIZE, color: CONFIG.DEBUG_LABEL_COLOR,
      backgroundColor: CONFIG.DEBUG_LABEL_BG, padding: CONFIG.DEBUG_LABEL_PAD,
    }).setOrigin(0, 1).setDepth(CONFIG.DEPTH_HUD);

    // Touch controls only on touch devices (§8, Step 17).
    this.touch = null;
    if (this.sys.game.device.input.touch && this.match.input1) {
      this.touch = new TouchControls(this, this.match);
      this.match.input1.virtual = this.touch;
    }
  }

  update(time) {
    this.touch?.update();
    this.drawBreath(time);
    this.drawRaidClock();
    this.drawScore();
    this.drawRaidInfo();
    this.drawStruggle();
    this.drawControlled();
    this.drawDebug();
  }

  // Struggle: raider's arm stretching toward the midline + tug meter between raider and midline (§9, §13).
  drawStruggle() {
    const g = this.tug;
    g.clear();
    const st = this.match.raid?.struggle;
    if (!st?.active) return;
    const r = st.raider;
    const midX = this.match.court.midX;
    const reach = (midX - r.x) * (st.meter / 100);
    g.lineStyle(CONFIG.ARM_WIDTH, CONFIG.ARM_COLOR, 1);
    g.lineBetween(r.x, r.y, r.x + reach, r.y);

    const { TUG_W: w, TUG_H: h, TUG_COLORS: c } = CONFIG;
    const x = (r.x + midX) / 2 - w / 2;
    const y = r.y - CONFIG.TUG_DY;
    g.fillStyle(c.back, 0.7);
    g.fillRect(x - 2, y - 2, w + 4, h + 4);
    g.fillStyle(c.hold, 1);
    g.fillRect(x, y, w, h);
    // Green grows from the midline side as the raider wins.
    const towardMidRight = midX > r.x;
    const fill = w * (st.meter / 100);
    g.fillStyle(c.raid, 1);
    g.fillRect(towardMidRight ? x + w - fill : x, y, fill, h);
    g.fillStyle(c.mark, 1);
    g.fillRect(x + w / 2 - 1, y - 3, 2, h + 6);
  }

  // "SAB 18 – 15 NAR", left team first, + 7 players-on-court dots under each name (§13).
  drawScore() {
    const L = this.match.teamOnSide('left');
    const R = this.match.teamOnSide('right');
    if (!L || !R) return;
    this.scoreText.setText(`${L.team.short}  ${L.score}  –  ${R.score}  ${R.team.short}`);
    const m = this.match.manager;
    if (this.match.practice) {
      this.halfText.setText('PRACTICE');
      this.clockText.setText(`RAID ${Math.min(this.match.practice.raids + 1, CONFIG.PRACTICE_RAIDS)}/${CONFIG.PRACTICE_RAIDS}  ·  ${this.match.practice.points} pts`);
    } else if (m) {
      const golden = m.phase === 'golden';
      this.halfText.setText(golden ? 'GOLDEN RAID' : m.half === 1 ? '1st HALF' : '2nd HALF');
      const secs = Math.ceil(m.clockS);
      this.clockText.setText(golden ? '' : `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`);
    }

    const g = this.dots;
    g.clear();
    const cx = CONFIG.GAME_W / 2;
    for (const [t, dir] of [[L, -1], [R, 1]]) {
      const color = parseInt(t.team.color.slice(1), 16);
      const startX = cx + dir * CONFIG.DOTS_DX - (3 * CONFIG.DOT_GAP);
      t.players.forEach((p, i) => {
        g.fillStyle(p.isOut ? CONFIG.DOT_OUT_COLOR : color, 1);
        g.fillCircle(startX + i * CONFIG.DOT_GAP, CONFIG.DOTS_Y, CONFIG.DOT_R);
      });
    }
  }

  // Tags this raid + bonus, and the DO OR DIE / SUPER TACKLE CHANCE banners.
  drawRaidInfo() {
    const raid = this.match.raid;
    const live = raid?.state && raid.state !== RAID.RESOLVE;
    if (!live) { this.tagsText.setText(''); this.banner.setText(''); return; }

    const tags = raid.tagged.length;
    this.tagsText.setText(`TAGS: ${tags}${raid.bonus ? '   ★ BONUS' : ''}`)
      .setColor(raid.bonus ? CONFIG.BONUS_COLOR : '#ffffff');

    if (raid.isDoOrDie) {
      this.banner.setText('DO OR DIE').setColor(CONFIG.BANNER_COLORS.doOrDie);
    } else if (isSuperTackle(raid.activeDefenders().length)) {
      this.banner.setText('SUPER TACKLE CHANCE').setColor(CONFIG.BANNER_COLORS.superTackle);
    } else {
      this.banner.setText('');
    }
  }

  // Debug overlay (toggle with `): each team's out-box order = revival order.
  drawDebug() {
    if (!this.match.debugOn) { this.debugText.setVisible(false); return; }
    const lines = Object.values(this.match.teams).map((t) => {
      const names = t.outQueue.map((id, i) => `${i + 1}.${this.match.player(id).name}`);
      return `${t.team.short} out (${t.side}): ${names.join(' ') || '—'}   empty raids: ${t.emptyStreak}`;
    });
    this.debugText.setVisible(true).setText(lines.join('\n'));
  }

  // Raid clock (30 → 0) under the raiding team's half.
  drawRaidClock() {
    const raid = this.match.raid;
    if (!raid?.raider || this.match.betweenRaids) { this.raidClock.setVisible(false); return; }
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
    this.drawBubble(this.match.activeRaider?.());
    const raider = this.match.humanRaider?.();
    if (!raider) return;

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

  }

  // "KABADDI KABADDI…" bubble while any raider chants in the enemy half; shakes when breath is low.
  drawBubble(raider) {
    const show = Boolean(raider?.chanting && raider.isInEnemyHalf());
    this.bubble.setVisible(show);
    if (!show) return;
    const shake = raider.breath < CONFIG.BREATH_RED ? CONFIG.BUBBLE_SHAKE_PX : 0;
    this.bubble.setPosition(
      raider.x + Phaser.Math.Between(-shake, shake),
      raider.y - CONFIG.BUBBLE_OFFSET + Phaser.Math.Between(-shake, shake),
    );
  }

  // Ring + arrow marker over the human-controlled defender, line to the chain partner.
  drawControlled() {
    const g = this.marker;
    g.clear();
    const A = CONFIG.ART;
    const r = this.match.activeRaider();
    const c = this.match.controlled;
    if (!c || !r || c.state === 'OUT') return;
    g.lineStyle(CONFIG.MARKER_W, CONFIG.MARKER_COLOR, 1);
    g.strokeCircle(c.x, c.y, CONFIG.MARKER_R);
    const ay = c.y - A.arrowDy;
    g.fillStyle(A.arrowColor, 1);
    g.fillTriangle(c.x - A.arrowW / 2, ay - A.arrowH, c.x + A.arrowW / 2, ay - A.arrowH, c.x, ay);
    if (c.chainPartner) {
      g.lineStyle(CONFIG.MARKER_W, CONFIG.CHAIN_COLOR, 1);
      g.lineBetween(c.x, c.y, c.chainPartner.x, c.chainPartner.y);
    }
  }
}
