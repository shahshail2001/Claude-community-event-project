import * as Phaser from 'phaser';
import { CONFIG, courtGeometry, slotToPx } from '../config.js';
import { getTeam } from '../data/teams.js';
import Player from '../entities/Player.js';
import InputManager from '../systems/InputManager.js';
import RaidManager, { RAID } from '../systems/RaidManager.js';
import Defender, { DSTATE } from '../entities/Defender.js';
import DefenderAI from '../systems/DefenderAI.js';
import { applyRaid, isDoOrDie, OUTCOME } from '../systems/Rules.js';

// The court + gameplay orchestration.
export default class MatchScene extends Phaser.Scene {
  constructor() {
    super('MatchScene');
  }

  init() {
    this.debugOn = CONFIG.DEBUG_START_ON;
    this.debugLabels = [];
    // keyed by team id: { team, players, side, score, outQueue: [player ids], emptyStreak }
    this.teams = {};
    this.raidNo = 0;
    this.timeScale = 1; // < 1 during slow motion
    this.defenders = []; // Defender[] for the current raid
    this.difficulty = CONFIG.DIFFICULTY[CONFIG.DEV_DIFFICULTY];
  }

  create() {
    this.court = courtGeometry();
    this.drawCourt();
    this.createDebugLabels();
    this.createTeams();

    this.input1 = new InputManager(this, 'solo');
    this.raid = new RaidManager(this);
    this.defenderAI = new DefenderAI(this.difficulty);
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
    const dtS = (Math.min(delta, CONFIG.MAX_DT_MS) / 1000) * this.timeScale;
    this.raid.update(dtS, this.input1.read());
    const inPlay = this.raid.isActive();
    const live = this.defenders.filter((d) => d.state !== DSTATE.OUT);
    this.defenderAI.update(dtS, live, this.raid, inPlay);
    if (this.raid.state === RAID.RESOLVE) for (const d of this.defenders) d.player.stop();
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

  player(id) {
    for (const t of Object.values(this.teams)) {
      const p = t.players.find((pl) => pl.id === id);
      if (p) return p;
    }
    return null;
  }

  onCourt(teamState) {
    return teamState.players.filter((p) => !p.isOut);
  }

  // ── Setup ──────────────────────────────────────────────

  // TEMPORARY team/side choice from config until Step 9 (Team Select / Toss).
  createTeams() {
    for (const side of ['left', 'right']) {
      const team = getTeam(side === 'left' ? CONFIG.DEV_TEAM_LEFT : CONFIG.DEV_TEAM_RIGHT);
      const players = team.players.map((entry) => new Player(this, entry, team));
      this.teams[team.id] = { team, players, side, score: 0, outQueue: [], emptyStreak: 0 };
    }
    this.placeTeams();
  }

  // Returns the defending team's placements [{ player, x, y }] (their formation homes).
  placeTeams(defendingSide = CONFIG.DEV_DEFENDING_SIDE, formation = CONFIG.DEV_FORMATION) {
    let homes = [];
    for (const t of Object.values(this.teams)) {
      const slots = t.side === defendingSide ? CONFIG.FORMATIONS[formation] : CONFIG.WAITING_SLOTS;
      const placed = this.placeInSlots(t.players.filter((p) => !p.isOut), slots, t.side);
      if (t.side === defendingSide) homes = placed;
    }
    return homes;
  }

  // TEMPORARY: the human's team raids every time until the match flow (Step 9).
  startDevRaid() {
    this.raidNo += 1;
    const raidingSide = CONFIG.DEV_DEFENDING_SIDE === 'left' ? 'right' : 'left';
    const raiding = this.teamOnSide(raidingSide);
    const defending = this.teamOnSide(CONFIG.DEV_DEFENDING_SIDE);
    const available = this.onCourt(raiding);
    const player = available[CONFIG.DEV_RAIDER_INDEX % available.length];
    this.beginRaid(raiding, defending, player);
  }

  beginRaid(raiding, defending, player) {
    for (const t of Object.values(this.teams)) for (const p of t.players) p.setAlpha(1);
    const homes = this.placeTeams(defending.side);
    this.defenders = homes.map((h) => new Defender(h.player, defending.side, h, this.difficulty));
    this.layoutOutBoxes(false);
    this.placeRaider(player, raiding.side);
    this.input1.clear();
    const fade = (p) => p.setAlpha(CONFIG.TAGGED_ALPHA);
    const foul = (p) => {
      fade(p);
      const d = this.defenders.find((x) => x.player === p);
      if (d) d.state = DSTATE.OUT;
    };
    this.raid.start({
      raidingTeam: raiding, defendingTeam: defending, raiderPlayer: player,
      isDoOrDie: isDoOrDie(raiding.emptyStreak),
      onTag: fade, onFoul: foul,
      onEscape: (done) => this.midlineSlowMo(done),
      onResolve: (result) => this.onRaidResolved(result),
    });
  }

  // §9: 0.5 s slow motion + "MIDLINE!" when the raider drags the holders to the midline.
  midlineSlowMo(done) {
    this.timeScale = CONFIG.SLOWMO_SCALE;
    this.physics.world.timeScale = 1 / CONFIG.SLOWMO_SCALE; // Arcade: >1 = slower
    const text = this.add.text(CONFIG.GAME_W / 2, CONFIG.GAME_H / 2, 'MIDLINE!', {
      fontFamily: 'Arial', fontStyle: 'bold', fontSize: CONFIG.MIDLINE_TEXT_SIZE, color: CONFIG.MIDLINE_TEXT_COLOR,
    }).setOrigin(0.5).setStroke('#000000', 8).setDepth(CONFIG.DEPTH.DEBUG);
    this.time.delayedCall(CONFIG.SLOWMO_MS, () => {
      this.timeScale = 1;
      this.physics.world.timeScale = 1;
      text.destroy();
      done();
    });
  }

  placeRaider(player, side) {
    const dir = side === 'left' ? -1 : 1;
    player.setPosition(this.court.midX + dir * CONFIG.RAIDER_START_D * CONFIG.PX_PER_M,
      this.court.top + this.court.height / 2);
  }

  // Rules.js works on plain data; this is the bridge.
  rulesState() {
    const out = {};
    for (const [id, t] of Object.entries(this.teams)) {
      out[id] = {
        score: t.score,
        emptyStreak: t.emptyStreak,
        roster: t.players.map((p) => p.id),
        onCourt: t.players.filter((p) => !p.isOut).map((p) => p.id),
        outQueue: [...t.outQueue],
      };
    }
    return out;
  }

  writeRulesState(state) {
    for (const [id, s] of Object.entries(state)) {
      const t = this.teams[id];
      t.score = s.score;
      t.emptyStreak = s.emptyStreak;
      t.outQueue = [...s.outQueue];
      for (const p of t.players) p.isOut = !s.onCourt.includes(p.id);
    }
  }

  onRaidResolved(result) {
    const wasOut = new Set(Object.values(this.teams).flatMap((t) => t.outQueue));
    const res = applyRaid(this.rulesState(), result.raidingTeamId, result.defendingTeamId, result.raiderId, result);
    this.writeRulesState(res.teams);
    this.lastRaid = { result, res };
    this.layoutOutBoxes(true);
    this.walkBackRevived(wasOut);
    const popup = this.describeRaid(result, res);
    this.scene.launch('RaidResultScene', { ...popup, onClose: () => this.startDevRaid() });
  }

  // Popup text (§12.7). Tone is from the raiding team's point of view for now.
  describeRaid(result, res) {
    const s = res.score;
    const raidPts = res.points[result.raidingTeamId];
    const defPts = res.points[result.defendingTeamId];
    const tone = raidPts > defPts ? 'good' : defPts > raidPts ? 'bad' : 'neutral';
    const parts = [];
    if (s.touchPoints) parts.push(`${s.touchPoints} touch point${s.touchPoints > 1 ? 's' : ''}`);
    if (s.foulPoints) parts.push(`${s.foulPoints} defender${s.foulPoints > 1 ? 's' : ''} stepped out`);
    if (s.bonusPoints) parts.push('bonus');

    let title;
    let sub;
    if (s.doOrDieFailed) { title = 'DO OR DIE FAILED'; sub = 'No point scored — raider out'; }
    else if (result.outcome === OUTCOME.TACKLED) {
      title = s.superTackle ? `SUPER TACKLE! +${s.tacklePoints}` : `TACKLED! +${s.tacklePoints}`;
      sub = parts.length ? `Raiders still get: ${parts.join(', ')}` : 'Raider stopped';
    } else if (result.outcome === OUTCOME.RAIDER_OUT) { title = 'RAIDER OUT!'; sub = result.reason; }
    else if (s.raidTotal > 0) {
      title = `${result.outcome === OUTCOME.ESCAPED ? 'MIDLINE ESCAPE' : 'SUCCESSFUL RAID'} +${s.raidTotal}`;
      sub = parts.join(' · ');
    } else { title = 'EMPTY RAID'; sub = result.reason; }

    if (res.allOut.length) {
      const who = res.allOut.map((id) => this.teams[id].team.name).join(' & ');
      sub = `${title} · ${who} all out (+${CONFIG.ALL_OUT_POINTS})`;
      title = 'ALL OUT!';
    }
    return { title, subtitle: sub, tone };
  }

  // Out players sit in their side's out box in out order (= revival order, §5).
  seatPosition(side, index) {
    const box = this.court.outBox[side];
    const m = CONFIG.PX_PER_M;
    return { x: box.x + box.w / 2, y: box.y + (CONFIG.OUTBOX_PAD_M + (index + 0.5) * CONFIG.OUTBOX_SEAT_M) * m };
  }

  // Revived players (and an all-out team) walk from the out box back into their half.
  walkBackRevived(wasOut) {
    const m = CONFIG.PX_PER_M;
    for (const t of Object.values(this.teams)) {
      const dir = t.side === 'left' ? -1 : 1;
      for (const p of t.players) {
        if (!p.isOut && wasOut.has(p.id)) {
          p.walkTo(this.court.midX + dir * CONFIG.REVIVE_RETURN_D * m, p.y, CONFIG.OUT_WALK_MS);
        }
      }
    }
  }

  layoutOutBoxes(animate) {
    for (const t of Object.values(this.teams)) {
      t.outQueue.forEach((id, i) => {
        const p = this.player(id);
        const { x, y } = this.seatPosition(t.side, i);
        p.setAlpha(1);
        if (animate) p.walkTo(x, y, CONFIG.OUT_WALK_MS);
        else p.setPosition(x, y);
      });
    }
  }

  // Works for any number of players (1–7). Uses the slots in SLOT_PRIORITY order, so a short-handed
  // team keeps its corners and centre filled. Role matches are placed first; leftover slots take
  // whoever is left.
  placeInSlots(players, slots, side) {
    const chosen = CONFIG.SLOT_PRIORITY.slice(0, players.length).map((i) => slots[i]);
    const free = [...players];
    const pending = [];
    const placed = [];
    const put = (player, slot) => {
      const { x, y } = slotToPx(slot, side);
      player.setPosition(x, y);
      placed.push({ player, x, y });
    };
    for (const slot of chosen) {
      const i = free.findIndex((pl) => pl.role === slot.role);
      if (i === -1) { pending.push(slot); continue; }
      put(free.splice(i, 1)[0], slot);
    }
    for (const slot of pending) put(free.shift(), slot);
    return placed;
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
