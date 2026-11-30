import * as Phaser from 'phaser';
import { CONFIG, courtGeometry, slotToPx } from '../config.js';
import { getTeam } from '../data/teams.js';
import Player from '../entities/Player.js';
import InputManager from '../systems/InputManager.js';
import RaidManager, { RAID } from '../systems/RaidManager.js';
import Defender, { DSTATE } from '../entities/Defender.js';
import DefenderAI from '../systems/DefenderAI.js';
import RaiderAI from '../systems/RaiderAI.js';
import { otherSide } from '../config.js';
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
    this.gameMs = 0;    // scaled game time (for the PERFECT grab window)
    this.controlled = null; // human-controlled Defender when the human team defends
    this.idleMs = 0;
    this.whiffMs = 0;
    this.grabRangeSince = null;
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
    this.raiderAI = new RaiderAI(this.difficulty);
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
    this.gameMs += dtS * 1000;
    const intent = this.input1.read();
    let raidIntent = intent;
    if (this.raid.raider && !this.isHumanRaid()) {
      raidIntent = this.raiderAI.update(dtS, this.raid, this.defenders);
      this.updateHumanDefence(dtS, intent);
    }
    this.raid.update(dtS, raidIntent);
    const inPlay = this.raid.isActive();
    const live = this.defenders.filter((d) => d.state !== DSTATE.OUT);
    this.defenderAI.update(dtS, live, this.raid, inPlay);
    if (this.raid.state === RAID.RESOLVE) for (const d of this.defenders) d.player.stop();
  }

  syncViews() {
    for (const t of Object.values(this.teams)) for (const p of t.players) p.syncView();
  }

  // Read by HUDScene: the raider on court (null between raids).
  activeRaider() {
    return this.raid.state && this.raid.state !== RAID.RESOLVE ? this.raid.raider : null;
  }

  // Read by HUDScene: the breath bar is only shown for a human raider (§13).
  humanRaider() {
    return this.isHumanRaid() ? this.activeRaider() : null;
  }

  isHuman(teamState) {
    return teamState?.team.id === this.humanTeamId;
  }

  isHumanRaid() {
    return Boolean(this.raid.opts) && this.isHuman(this.raid.opts.raidingTeam);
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
    this.humanTeamId = this.teamOnSide(CONFIG.DEV_HUMAN_SIDE).team.id;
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

  // TEMPORARY until the match flow (Step 9): teams simply alternate, human team first.
  startDevRaid() {
    this.raidNo += 1;
    const human = this.teams[this.humanTeamId];
    const ai = this.teamOnSide(otherSide(human.side));
    const [raiding, defending] = this.raidNo % 2 === 1 ? [human, ai] : [ai, human];
    const available = this.onCourt(raiding);
    const player = this.isHuman(raiding)
      ? available[CONFIG.DEV_RAIDER_INDEX % available.length]
      : available.slice().sort((a, b) => b.stats.raidSkill - a.stats.raidSkill)[0];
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
    if (!this.isHuman(raiding)) this.raiderAI.reset(this.raid);
    this.setControlled(this.isHuman(defending) ? this.nearestDefender() : null);
  }

  // ── Human defending (§8) ───────────────────────────────

  freeDefenders() {
    return this.defenders.filter((d) => d.state !== DSTATE.OUT && d.state !== DSTATE.HOLDING);
  }

  nearestDefender() {
    const r = this.raid.raider;
    const free = this.freeDefenders();
    if (!r) return free[0] ?? null;
    return free.sort((a, b) => a.player.distanceTo(r.player) - b.player.distanceTo(r.player))[0] ?? null;
  }

  setControlled(d) {
    if (this.controlled === d) return;
    if (this.controlled) {
      this.unlinkChain();
      this.controlled.humanControlled = false;
      if (this.controlled.state === DSTATE.HUMAN) this.controlled.state = DSTATE.HOLD;
    }
    this.controlled = d;
    this.grabRangeSince = null;
    this.idleMs = 0;
    if (d) { d.humanControlled = true; d.state = DSTATE.HUMAN; }
  }

  unlinkChain() {
    const c = this.controlled;
    if (!c?.chainPartner) return;
    const p = c.chainPartner;
    p.followLeader = null;
    p.chainPartner = null;
    if (p.state === DSTATE.CHAIN) p.state = DSTATE.HOLD;
    c.chainPartner = null;
  }

  updateHumanDefence(dtS, intent) {
    const raid = this.raid;
    const ms = dtS * 1000;
    this.whiffMs = Math.max(0, this.whiffMs - ms);
    if (!raid.isActive()) { this.controlled?.player.stop(); return; }

    // Switching: Q/TAB cycles; AUTO_SWITCH picks the nearest when needed (§8).
    const c0 = this.controlled;
    const invalid = !c0 || c0.state === DSTATE.OUT || (c0.state === DSTATE.HOLDING && raid.state !== RAID.STRUGGLE);
    const moving = intent.mx !== 0 || intent.my !== 0;
    this.idleMs = moving ? 0 : this.idleMs + ms;
    if (intent.switch) {
      const free = this.freeDefenders();
      const i = free.indexOf(c0);
      this.setControlled(free[(i + 1) % free.length] ?? null);
    } else if (invalid || (this.settingAutoSwitch() && this.idleMs >= CONFIG.AUTO_SWITCH_IDLE_MS
      && raid.state === RAID.IN_RAID && c0?.state === DSTATE.HUMAN && !c0.chainPartner)) {
      const n = this.nearestDefender();
      if (n && n !== c0) this.setControlled(n);
      this.idleMs = 0;
    }
    const c = this.controlled;
    if (!c) return;

    if (raid.state === RAID.STRUGGLE) {
      // Mash the key pointing AWAY from the midline (= toward the own end line).
      raid.holdTaps += intent.taps[c.side] ?? 0;
      if (c.state !== DSTATE.HOLDING) {
        c.moveDir(intent.mx, intent.my);
        if (intent.grab && c.player.gapTo(raid.raider.player) <= CONFIG.GRAB_RANGE) raid.joinStruggle(c);
      }
      return;
    }

    c.moveDir(intent.mx, intent.my);

    // PERFECT window: J within PERFECT_WINDOW_MS of the raider coming into grab range.
    const inRange = Boolean(raid.raider) && c.player.gapTo(raid.raider.player) <= CONFIG.GRAB_RANGE;
    if (inRange && this.grabRangeSince === null) this.grabRangeSince = this.gameMs;
    if (!inRange) this.grabRangeSince = null;

    if (intent.grab && this.whiffMs === 0) {
      if (inRange && raid.state === RAID.IN_RAID) {
        const perfect = this.gameMs - this.grabRangeSince <= CONFIG.PERFECT_WINDOW_MS;
        if (raid.grab(c, { perfect }) && perfect) this.flashText('PERFECT!');
      } else {
        this.whiffMs = CONFIG.GRAB_WHIFF_MS;
      }
    }

    // K: nearest free teammate links hands and follows (press again to let go).
    if (intent.chain) {
      if (c.chainPartner) this.unlinkChain();
      else {
        const p = this.freeDefenders().filter((d) => d !== c)
          .sort((a, b) => a.player.distanceTo(c.player) - b.player.distanceTo(c.player))[0];
        if (p) { c.chainPartner = p; p.chainPartner = c; p.followLeader = c; p.state = DSTATE.CHAIN; }
      }
    }
  }

  settingAutoSwitch() {
    return this.registry.get('autoSwitch') ?? CONFIG.AUTO_SWITCH;
  }

  flashText(text) {
    const t = this.add.text(this.controlled.x, this.controlled.y - CONFIG.MARKER_R * 2, text, {
      fontFamily: 'Arial', fontStyle: 'bold', fontSize: CONFIG.PERFECT_TEXT_SIZE, color: CONFIG.PERFECT_TEXT_COLOR,
    }).setOrigin(0.5).setStroke('#000000', 5).setDepth(CONFIG.DEPTH.DEBUG);
    this.tweens.add({ targets: t, y: t.y - CONFIG.FLOAT_TEXT_RISE, alpha: 0, duration: CONFIG.PERFECT_TEXT_MS,
      onComplete: () => t.destroy() });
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

  // Popup text (§12.7). Tone (green/red) is from the human team's point of view.
  describeRaid(result, res) {
    const s = res.score;
    const raidPts = res.points[result.raidingTeamId];
    const defPts = res.points[result.defendingTeamId];
    const humanRaiding = result.raidingTeamId === this.humanTeamId;
    const mine = humanRaiding ? raidPts : defPts;
    const theirs = humanRaiding ? defPts : raidPts;
    const tone = mine > theirs ? 'good' : theirs > mine ? 'bad' : 'neutral';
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
