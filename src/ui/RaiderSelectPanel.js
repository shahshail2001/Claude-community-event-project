import { CONFIG } from '../config.js';

// Before each human raid (§12.6): 7 player cards with stamina bars. ←/→ (A/D) or 1–7 to choose,
// ENTER / SPACE to accept (default = next in rotation), or click a card.
export default class RaiderSelectPanel {
  constructor(scene) {
    this.scene = scene;
    this.objects = [];
    this.open = false;
    const kb = scene.input.keyboard;
    const on = (ev, fn) => kb.on(ev, (e) => { if (this.open) fn(e); });
    on('keydown-LEFT', () => this.move(-1));
    on('keydown-A', () => this.move(-1));
    on('keydown-RIGHT', () => this.move(1));
    on('keydown-D', () => this.move(1));
    on('keydown-ENTER', () => this.accept());
    on('keydown-SPACE', () => this.accept());
    on('keydown', (e) => {
      const n = Number(e.key);
      if (n >= 1 && n <= 7 && this.players[n - 1] && !this.players[n - 1].isOut) { this.index = n - 1; this.accept(); }
    });
  }

  // players: the raiding team's 7 Players; def: default pick; onPick(player)
  show(teamName, players, def, onPick, heading = 'CHOOSE YOUR RAIDER') {
    this.hide();
    this.open = true;
    this.players = players;
    this.onPick = onPick;
    this.index = Math.max(0, players.indexOf(def));
    const s = this.scene;
    const U = CONFIG.UI;
    const cx = CONFIG.GAME_W / 2;
    const y = CONFIG.CARD_Y;
    const step = CONFIG.CARD_W + CONFIG.CARD_GAP;
    const x0 = cx - (step * (players.length - 1)) / 2;
    const add = (o) => { this.objects.push(o.setDepth(CONFIG.DEPTH_HUD + 10)); return o; };
    const txt = (x, yy, str, size, color, bold = false) => add(s.add.text(x, yy, str, {
      fontFamily: CONFIG.FONT, fontSize: size, color, fontStyle: bold ? 'bold' : 'normal', align: 'center',
    }).setOrigin(0.5));

    add(s.add.rectangle(cx, y, CONFIG.GAME_W, CONFIG.CARD_H + 140, 0x000000, 0.7));
    txt(cx, y - CONFIG.CARD_H / 2 - 40, `${heading} — ${teamName}`, U.headFont, U.accent, true);
    txt(cx, y + CONFIG.CARD_H / 2 + 34, '←/→ or 1–7 to choose · ENTER to raid', U.smallFont, U.dim);

    this.cards = players.map((p, i) => {
      const x = x0 + i * step;
      const card = add(s.add.rectangle(x, y, CONFIG.CARD_W, CONFIG.CARD_H, U.panel, 1));
      if (!p.isOut) card.setInteractive({ useHandCursor: true }).on('pointerdown', () => { this.index = i; this.accept(); });
      const dim = p.isOut ? U.dim : U.text;
      txt(x, y - 62, `${i + 1}`, U.smallFont, U.dim);
      add(s.add.circle(x, y - 30, CONFIG.PLAYER_RADIUS, parseInt(p.team.color.slice(1), 16), p.isOut ? 0.35 : 1));
      txt(x, y - 30, String(p.jerseyNumber), U.smallFont, p.team.textColor, true);
      txt(x, y + 4, p.name, U.bodyFont, dim, true);
      txt(x, y + 26, p.isOut ? 'OUT' : `${p.role.toUpperCase()} · RAID ${p.stats.raidSkill}`, U.smallFont, p.isOut ? U.bad : U.dim);
      const bw = CONFIG.CARD_W - 30;
      add(s.add.rectangle(x, y + 52, bw, CONFIG.STAMINA_BAR_H, 0x000000, 1));
      const frac = p.stamina / CONFIG.STAMINA_MAX;
      const col = frac > CONFIG.BREATH_YELLOW ? CONFIG.BREATH_COLORS.green : frac > CONFIG.BREATH_RED ? CONFIG.BREATH_COLORS.yellow : CONFIG.BREATH_COLORS.red;
      add(s.add.rectangle(x - bw / 2, y + 52, bw * frac, CONFIG.STAMINA_BAR_H, col, 1).setOrigin(0, 0.5));
      txt(x, y + 70, `stamina ${Math.round(p.stamina)}`, U.smallFont, U.dim);
      return card;
    });
    this.refresh();
  }

  move(d) {
    const n = this.players.length;
    let i = this.index;
    for (let k = 0; k < n; k++) {
      i = (i + d + n) % n;
      if (!this.players[i].isOut) break;
    }
    this.index = i;
    this.refresh();
  }

  refresh() {
    this.cards.forEach((c, i) => c.setStrokeStyle(i === this.index ? 4 : 1, i === this.index ? CONFIG.UI.stroke : 0x000000, 1));
  }

  accept() {
    const p = this.players[this.index];
    if (!this.open || !p || p.isOut) return;
    const cb = this.onPick;
    this.hide();
    cb(p);
  }

  hide() {
    this.open = false;
    for (const o of this.objects) o.destroy();
    this.objects = [];
  }
}
