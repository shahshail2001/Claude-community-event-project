import * as Phaser from 'phaser';
import { CONFIG, courtGeometry, slotToPx } from '../config.js';
import { getTeam } from '../data/teams.js';
import Player from '../entities/Player.js';
import InputManager from '../systems/InputManager.js';
import RaidManager, { RAID } from '../systems/RaidManager.js';

// The court + gameplay orchestration.
export default class MatchScene extends Phaser.Scene {
  constructor() {
    super('MatchScene');
  }

  init() {
    this.debugOn = CONFIG.DEBUG_START_ON;
    this.debugLabels = [];
    this.teams = {};    // keyed by team id: { team, players, side }
    this.raidNo = 0;
  }

  create() {
    this.court = courtGeometry();
    this.drawCourt();
    this.createDebugLabels();
    this.createTeams();

    this.input1 = new InputManager(this, 'solo');
    this.raid = new RaidManager(this);
    this.startDevRaid();

    const key = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.BACKTICK);
    key.on('down', () => this.setDebug(!this.debugOn));
    this.setDebug(this.debugOn);

    this.events.on('postupdate', this.syncViews, this);
    this.scene.launch('HUDScene', { match: this });
    this.events.once('shutdown', () => {
      this.events.off('postupdate', this.syncViews, this);
      this.scene.stop('HUDScene');
    });
  }

  update(time, delta) {
    const dtS = Math.min(delta, CONFIG.MAX_DT_MS) / 1000;
    this.raid.update(dtS, this.input1.read());
  }

  syncViews() {
    for (const t of Object.values(this.teams)) for (const p of t.players) p.syncView();
  }

  // Read by HUDScene: the raider whose breath bar is shown.
  humanRaider() {
    return this.raid.state && this.raid.state !== RAID.RESOLVE ? this.raid.raider : null;
  }

  teamOnSide(side) {
    return Object.values(this.teams).find((t) => t.side === side);
  }

  // ── Setup ──────────────────────────────────────────────

  // TEMPORARY team/side choice from config until Step 9 (Team Select / Toss).
  createTeams() {
    for (const side of ['left', 'right']) {
      const team = getTeam(side === 'left' ? CONFIG.DEV_TEAM_LEFT : CONFIG.DEV_TEAM_RIGHT);
      const players = team.players.map((entry) => new Player(this, entry, team));
      this.teams[team.id] = { team, players, side };
    }
    this.placeTeams();
  }

  placeTeams() {
    const defending = CONFIG.DEV_DEFENDING_SIDE;
    for (const t of Object.values(this.teams)) {
      const slots = t.side === defending ? CONFIG.FORMATIONS[CONFIG.DEV_FORMATION] : CONFIG.WAITING_SLOTS;
      this.placeInSlots(t.players.filter((p) => !p.isOut), slots, t.side);
    }
  }

  // TEMPORARY: the human raids every time with the same player until the match flow (Step 9).
  startDevRaid() {
    this.raidNo += 1;
    const raidingSide = CONFIG.DEV_DEFENDING_SIDE === 'left' ? 'right' : 'left';
    const raiding = this.teamOnSide(raidingSide);
    const defending = this.teamOnSide(CONFIG.DEV_DEFENDING_SIDE);
    const player = raiding.players[CONFIG.DEV_RAIDER_INDEX];
    this.placeTeams();
    this.placeRaider(player, raiding.side);
    this.input1.clear();
    this.raid.start({
      raidingTeam: raiding, defendingTeam: defending, raiderPlayer: player,
      onResolve: (result) => this.onRaidResolved(result),
    });
  }

  placeRaider(player, side) {
    const dir = side === 'left' ? -1 : 1;
    player.setPosition(this.court.midX + dir * CONFIG.RAIDER_START_D * CONFIG.PX_PER_M,
      this.court.top + this.court.height / 2);
  }

  onRaidResolved(result) {
    const popup = result.outcome === 'safe'
      ? { title: 'EMPTY RAID', subtitle: result.reason, tone: 'neutral' }
      : { title: 'RAIDER OUT!', subtitle: result.reason, tone: 'bad' };
    this.scene.launch('RaidResultScene', { ...popup, onClose: () => this.startDevRaid() });
  }

  // Works for any number of players (1–7). Uses the slots in SLOT_PRIORITY order, so a short-handed
  // team keeps its corners and centre filled. Role matches are placed first; leftover slots take
  // whoever is left.
  placeInSlots(players, slots, side) {
    const chosen = CONFIG.SLOT_PRIORITY.slice(0, players.length).map((i) => slots[i]);
    const free = [...players];
    const pending = [];
    for (const slot of chosen) {
      const i = free.findIndex((pl) => pl.role === slot.role);
      if (i === -1) { pending.push(slot); continue; }
      const { x, y } = slotToPx(slot, side);
      free.splice(i, 1)[0].setPosition(x, y);
    }
    for (const slot of pending) {
      const { x, y } = slotToPx(slot, side);
      free.shift().setPosition(x, y);
    }
  }

  // ── Court drawing (Step 1) ─────────────────────────────

  drawCourt() {
    const c = this.court;
    const g = this.add.graphics().setDepth(CONFIG.DEPTH.COURT);

    g.fillStyle(CONFIG.COURT_COLOR, 1);
    g.fillRect(c.left, c.top, c.width, c.height);

    for (const box of Object.values(c.outBox)) {
      g.fillStyle(CONFIG.OUTBOX_COLOR, 1);
      g.fillRect(box.x, box.y, box.w, box.h);
      g.lineStyle(CONFIG.THIN_LINE_WIDTH, CONFIG.LINE_COLOR, 1);
      g.strokeRect(box.x, box.y, box.w, box.h);
    }

    g.lineStyle(CONFIG.THIN_LINE_WIDTH, CONFIG.LINE_COLOR, 1);
    for (const x of [c.baulk.left, c.baulk.right, c.bonus.left, c.bonus.right]) {
      g.lineBetween(x, c.top, x, c.bottom);
    }

    g.lineStyle(CONFIG.LINE_WIDTH, CONFIG.LINE_COLOR, 1);
    g.lineBetween(c.midX, c.top, c.midX, c.bottom);
    g.strokeRect(c.left, c.top, c.width, c.height);
  }

  createDebugLabels() {
    const c = this.court;
    const half = CONFIG.COURT_W_M / 2;
    const y = c.top + CONFIG.DEBUG_LABEL_INSET;

    // One row per line type (end / bonus / baulk) so labels never overlap.
    const lines = [
      { x: c.left, text: `End line ${half} m`, ox: 0, row: 0 },
      { x: c.bonus.left, text: `Bonus ${CONFIG.BONUS_M} m`, ox: 1, row: 1 },
      { x: c.baulk.left, text: `Baulk ${CONFIG.BAULK_M} m`, ox: 1, row: 2 },
      { x: c.midX, text: 'Midline 0 m', ox: 0.5, row: 0 },
      { x: c.baulk.right, text: `Baulk ${CONFIG.BAULK_M} m`, ox: 0, row: 2 },
      { x: c.bonus.right, text: `Bonus ${CONFIG.BONUS_M} m`, ox: 0, row: 1 },
      { x: c.right, text: `End line ${half} m`, ox: 1, row: 0 },
    ];
    for (const l of lines) {
      this.addLabel(l.x, y + l.row * CONFIG.DEBUG_LABEL_ROW_GAP, l.text, l.ox, 0);
    }

    this.addLabel(c.midX, c.top - CONFIG.DEBUG_LABEL_OFFSET, `Side line · court ${CONFIG.COURT_W_M} × ${CONFIG.COURT_H_M} m`, 0.5, 1);
    this.addLabel(c.midX, c.bottom + CONFIG.DEBUG_LABEL_OFFSET, 'Side line', 0.5, 0);

    for (const [side, box] of Object.entries(c.outBox)) {
      this.addLabel(box.x + box.w / 2, box.y - CONFIG.DEBUG_LABEL_OFFSET, `Out box (${side})`, 0.5, 1);
    }
  }

  addLabel(x, y, text, originX, originY) {
    const label = this.add.text(x, y, text, {
      fontFamily: 'Arial',
      fontSize: CONFIG.DEBUG_LABEL_SIZE,
      color: CONFIG.DEBUG_LABEL_COLOR,
      backgroundColor: CONFIG.DEBUG_LABEL_BG,
      padding: CONFIG.DEBUG_LABEL_PAD,
    }).setOrigin(originX, originY).setDepth(CONFIG.DEPTH.DEBUG);
    this.debugLabels.push(label);
  }

  setDebug(on) {
    this.debugOn = on;
    for (const label of this.debugLabels) label.setVisible(on);
  }
}
