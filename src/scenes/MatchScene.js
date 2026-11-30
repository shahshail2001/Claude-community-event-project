import * as Phaser from 'phaser';
import { CONFIG, courtGeometry, slotToPx, otherSide } from '../config.js';
import { getTeam, TEAMS } from '../data/teams.js';
import Player from '../entities/Player.js';
import Defender, { DSTATE } from '../entities/Defender.js';
import InputManager from '../systems/InputManager.js';
import RaidManager, { RAID } from '../systems/RaidManager.js';
import MatchManager from '../systems/MatchManager.js';
import DefenderAI from '../systems/DefenderAI.js';
import RaiderAI from '../systems/RaiderAI.js';
import HumanDefence from '../systems/HumanDefence.js';
import { pickRaider, pickFormation, nextInRotation } from '../systems/TeamAI.js';
import { applyRaid, isDoOrDie, OUTCOME } from '../systems/Rules.js';
import Stats from '../systems/Stats.js';
import Audio from '../systems/Audio.js';
import CourtView from './CourtView.js';
import RaiderSelectPanel from '../ui/RaiderSelectPanel.js';

// The court + gameplay orchestration for one match.
// data (from Toss): { mode, humanTeamId, aiTeamId, difficulty, humanSide, firstRaidingTeamId }
export default class MatchScene extends Phaser.Scene {
  constructor() {
    super('MatchScene');
  }

  init(data) {
    const human = data.humanTeamId ?? TEAMS[0].id;
    this.setup = {
      mode: 'quick', humanTeamId: human, aiTeamId: TEAMS[1].id,
      difficulty: CONFIG.DEFAULT_DIFFICULTY, humanSide: 'left', firstRaidingTeamId: human, ...data,
    };
    this.debugOn = CONFIG.DEBUG_START_ON;
    this.teams = {};    // keyed by team id: { team, players, side, score, outQueue, emptyStreak, lastRaiderId }
    this.defenders = [];
    this.timeScale = 1; // < 1 during slow motion
    this.lastRaid = null;
    this.betweenRaids = true;
  }

  create() {
    this.court = courtGeometry();
    this.courtView = new CourtView(this, this.court);
    this.difficulty = CONFIG.DIFFICULTY[this.setup.difficulty];
    this.humanTeamId = this.setup.humanTeamId;
    this.createTeams();

    this.manager = new MatchManager([this.setup.humanTeamId, this.setup.aiTeamId], this.setup.firstRaidingTeamId);
    this.stats = new Stats(Object.values(this.teams).map((t) => ({
      id: t.team.id, name: t.team.name, players: t.players.map((p) => ({ id: p.id, name: p.name, jerseyNumber: p.jerseyNumber })),
    })));
    this.input1 = new InputManager(this, 'solo');
    this.raid = new RaidManager(this);
    this.defenderAI = new DefenderAI(this.difficulty);
    this.raiderAI = new RaiderAI(this.difficulty);
    this.humanDefence = new HumanDefence(this);
    this.panel = new RaiderSelectPanel(this);

    const kb = this.input.keyboard;
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.BACKTICK).on('down', () => this.setDebug(!this.debugOn));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.ESC).on('down', () => this.pauseMatch());
    this.setDebug(this.debugOn);

    this.events.on('postupdate', this.syncViews, this);
    this.scene.launch('HUDScene', { match: this });
    this.events.once('shutdown', () => {
      this.events.off('postupdate', this.syncViews, this);
      this.panel.hide();
      for (const k of ['HUDScene', 'RaidResultScene', 'PauseScene', 'HalfTimeScene']) this.scene.stop(k);
    });
    this.startNextRaid();
  }

  update(time, delta) {
    const dtS = (Math.min(delta, CONFIG.MAX_DT_MS) / 1000) * this.timeScale;
    const intent = this.input1.read();
    if (this.betweenRaids) return;

    let raidIntent = intent;
    if (this.raid.raider && !this.isHumanRaid()) {
      raidIntent = this.raiderAI.update(dtS, this.raid, this.defenders);
      this.humanDefence.update(dtS, intent);
    }
    const before = this.raid.state;
    this.raid.update(dtS, raidIntent);
    if (before === RAID.READY && this.raid.state === RAID.APPROACH) Audio.whistle();
    if (this.raid.isActive()) this.manager.tick(dtS);
    const r = this.raid.raider;
    if (this.raid.isActive() && r.chanting && r.isInEnemyHalf()) Audio.chant(dtS * 1000, r.breath);

    const live = this.defenders.filter((d) => d.state !== DSTATE.OUT);
    this.defenderAI.update(dtS, live, this.raid, this.raid.isActive());
    if (this.raid.state === RAID.RESOLVE) for (const d of this.defenders) d.player.stop();
  }

  syncViews() {
    for (const t of Object.values(this.teams)) for (const p of t.players) p.syncView();
  }

  // ── Queries (also used by HUDScene) ─────────────────────

  get controlled() {
    return this.humanDefence.controlled;
  }

  activeRaider() {
    return this.raid.state && this.raid.state !== RAID.RESOLVE && !this.betweenRaids ? this.raid.raider : null;
  }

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

  createTeams() {
    const sides = { [this.setup.humanTeamId]: this.setup.humanSide, [this.setup.aiTeamId]: otherSide(this.setup.humanSide) };
    for (const [id, side] of Object.entries(sides)) {
      const team = getTeam(id);
      const players = team.players.map((entry) => new Player(this, entry, team));
      this.teams[id] = { team, players, side, score: 0, outQueue: [], emptyStreak: 0, lastRaiderId: null };
    }
  }

  // Defending team in `formation`, raiding team in its waiting line. Returns the defenders' homes.
  placeTeams(defendingSide, formation) {
    let homes = [];
    for (const t of Object.values(this.teams)) {
      const slots = t.side === defendingSide ? CONFIG.FORMATIONS[formation] : CONFIG.WAITING_SLOTS;
      const placed = this.placeInSlots(this.onCourt(t), slots, t.side);
      if (t.side === defendingSide) homes = placed;
    }
    return homes;
  }

  // Works for any number of players (1–7): slots used in SLOT_PRIORITY order; role matches first.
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

  // ── Raid flow ──────────────────────────────────────────

  startNextRaid() {
    this.betweenRaids = true;
    const raiding = this.teams[this.manager.nextRaiderId];
    const defending = this.teams[this.manager.other(raiding.team.id)];
    this.placeTeams(defending.side, CONFIG.HUMAN_FORMATION);
    this.layoutOutBoxes(false);
    if (this.isHuman(raiding)) {
      const def = nextInRotation(raiding.players, raiding.lastRaiderId);
      this.panel.show(raiding.team.name, raiding.players, def, (p) => this.beginRaid(raiding, defending, p));
    } else {
      this.beginRaid(raiding, defending, pickRaider(raiding.players, isDoOrDie(raiding.emptyStreak)));
    }
  }

  beginRaid(raiding, defending, player) {
    for (const t of Object.values(this.teams)) for (const p of t.players) p.setAlpha(1);
    const formation = this.isHuman(defending)
      ? CONFIG.HUMAN_FORMATION
      : pickFormation(this.onCourt(defending).length, player);
    this.formation = formation;
    const homes = this.placeTeams(defending.side, formation);
    this.defenders = homes.map((h) => new Defender(h.player, defending.side, h, this.difficulty));
    this.layoutOutBoxes(false);
    this.placeRaider(player, raiding.side);
    raiding.lastRaiderId = player.id;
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
      onStruggleStart: () => Audio.thud(),
      onResolve: (result) => this.onRaidResolved(result),
    });
    if (!this.isHuman(raiding)) this.raiderAI.reset(this.raid);
    this.humanDefence.reset(this.isHuman(defending) ? this.defenders : [], this.raid);
    if (this.isHuman(defending)) this.humanDefence.setControlled(this.humanDefence.nearest());
    this.betweenRaids = false;
  }

  placeRaider(player, side) {
    const dir = side === 'left' ? -1 : 1;
    player.setPosition(this.court.midX + dir * CONFIG.RAIDER_START_D * CONFIG.PX_PER_M,
      this.court.top + this.court.height / 2);
  }

  // §9: 0.5 s slow motion + "MIDLINE!" when the raider drags the holders to the midline.
  midlineSlowMo(done) {
    this.timeScale = CONFIG.SLOWMO_SCALE;
    this.physics.world.timeScale = 1 / CONFIG.SLOWMO_SCALE; // Arcade: > 1 = slower
    const text = this.add.text(CONFIG.GAME_W / 2, CONFIG.GAME_H / 2, 'MIDLINE!', {
      fontFamily: CONFIG.FONT, fontStyle: 'bold', fontSize: CONFIG.MIDLINE_TEXT_SIZE, color: CONFIG.MIDLINE_TEXT_COLOR,
    }).setOrigin(0.5).setStroke('#000000', 8).setDepth(CONFIG.DEPTH.DEBUG);
    this.time.delayedCall(CONFIG.SLOWMO_MS, () => {
      this.timeScale = 1;
      this.physics.world.timeScale = 1;
      text.destroy();
      done();
    });
  }

  flashText(str, x, y) {
    const t = this.add.text(x, y - CONFIG.MARKER_R * 2, str, {
      fontFamily: CONFIG.FONT, fontStyle: 'bold', fontSize: CONFIG.PERFECT_TEXT_SIZE, color: CONFIG.PERFECT_TEXT_COLOR,
    }).setOrigin(0.5).setStroke('#000000', 5).setDepth(CONFIG.DEPTH.DEBUG);
    this.tweens.add({ targets: t, y: t.y - CONFIG.FLOAT_TEXT_RISE, alpha: 0, duration: CONFIG.PERFECT_TEXT_MS,
      onComplete: () => t.destroy() });
  }

  // ── After a raid ───────────────────────────────────────

  // Rules.js works on plain data; this is the bridge.
  rulesState() {
    const out = {};
    for (const [id, t] of Object.entries(this.teams)) {
      out[id] = {
        score: t.score, emptyStreak: t.emptyStreak,
        roster: t.players.map((p) => p.id),
        onCourt: this.onCourt(t).map((p) => p.id),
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
    this.betweenRaids = true;
    for (const t of Object.values(this.teams)) for (const p of t.players) p.stop();
    const wasOut = new Set(Object.values(this.teams).flatMap((t) => t.outQueue));
    const res = applyRaid(this.rulesState(), result.raidingTeamId, result.defendingTeamId, result.raiderId, result);
    this.writeRulesState(res.teams);
    this.applyStamina(result);
    this.stats.recordRaid(result, res, this.manager.half, this.manager.phase === 'golden');
    this.lastRaid = { result, res };
    this.events.emit('raid-resolved', result, res);
    this.layoutOutBoxes(true);
    this.walkBackRevived(wasOut);
    Audio.whistle();
    if (res.allOut.length) Audio.dhol();
    else if (result.outcome === OUTCOME.TACKLED || res.score.raiderOut) Audio.groan();
    else if (res.score.raidTotal > 0) Audio.roar();
    const popup = this.describeRaid(result, res);
    this.scene.launch('RaidResultScene', { ...popup, onClose: () => this.afterRaid(res) });
  }

  // §11: raid −12 for the raider, struggle −8 for everyone in it, +4 for others on court, +8 when out.
  applyStamina(result) {
    const C = CONFIG;
    const inStruggle = new Set(result.holders.length ? [result.raiderId, ...result.holders] : []);
    for (const t of Object.values(this.teams)) {
      for (const p of t.players) {
        let d;
        if (p.id === result.raiderId) d = -C.RAID_STAMINA_COST;
        else if (p.isOut) d = C.RECOVER_OUT;
        else d = C.RECOVER_PER_RAID;
        if (inStruggle.has(p.id)) d -= C.STRUGGLE_STAMINA_COST;
        p.stamina = Math.max(0, Math.min(C.STAMINA_MAX, p.stamina + d));
      }
    }
  }

  afterRaid(res) {
    const scores = Object.fromEntries(Object.entries(this.teams).map(([id, t]) => [id, t.score]));
    const next = this.manager.raidDone(res.points, scores);
    if (next === 'continue') return this.startNextRaid();
    if (next === 'halfTime') return this.halfTime();
    if (next === 'golden') {
      return this.scene.launch('RaidResultScene', {
        title: 'GOLDEN RAID!', subtitle: 'Scores level — one raid each, more points wins', tone: 'neutral',
        onClose: () => this.startNextRaid(),
      });
    }
    return this.finish();
  }

  teamSummary() {
    return [this.setup.humanTeamId, this.setup.aiTeamId].map((id) => {
      const t = this.teams[id];
      return { id, name: t.team.name, short: t.team.short, score: t.score, color: t.team.color };
    });
  }

  halfTime() {
    this.betweenRaids = true;
    this.scene.pause();
    this.scene.setVisible(false, 'HUDScene');
    this.scene.launch('HalfTimeScene', {
      teams: this.teamSummary(),
      stats: this.stats.summary(),
      humanTeamId: this.humanTeamId,
      onContinue: () => {
        for (const t of Object.values(this.teams)) t.side = otherSide(t.side); // §6: switch sides
        this.manager.startSecondHalf();
        this.scene.setVisible(true, 'HUDScene');
        this.scene.resume();
        this.startNextRaid();
      },
    });
  }

  finish() {
    const teams = this.teamSummary();
    const winnerId = teams[0].score > teams[1].score ? teams[0].id : teams[1].id;
    this.scene.start('FullTimeScene', {
      teams, winnerId, humanTeamId: this.humanTeamId, setup: this.setup,
      golden: this.manager.golden?.round ?? 0, stats: this.stats.summary(),
    });
  }

  pauseMatch() {
    if (this.scene.isActive('PauseScene') || this.scene.isActive('HalfTimeScene')) return;
    const overlays = ['HUDScene', 'RaidResultScene'].filter((k) => this.scene.isActive(k));
    this.scene.pause();
    for (const k of overlays) this.scene.pause(k);
    this.scene.launch('PauseScene', {
      onResume: () => { this.scene.resume(); for (const k of overlays) this.scene.resume(k); this.input1.clear(); },
      onRestart: () => this.scene.restart(this.setup),
      onQuit: () => this.scene.start('MenuScene'),
    });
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
      sub = parts.length ? `Raiders still get: ${parts.join(', ')}` : result.reason;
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

  // ── Out box ────────────────────────────────────────────

  // Out players sit in their side's out box in out order (= revival order, §5).
  seatPosition(side, index) {
    const box = this.court.outBox[side];
    const m = CONFIG.PX_PER_M;
    return { x: box.x + box.w / 2, y: box.y + (CONFIG.OUTBOX_PAD_M + (index + 0.5) * CONFIG.OUTBOX_SEAT_M) * m };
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

  // Revived players (and an all-out team) walk from the out box back into their half.
  walkBackRevived(wasOut) {
    const m = CONFIG.PX_PER_M;
    for (const t of Object.values(this.teams)) {
      const dir = t.side === 'left' ? -1 : 1;
      for (const p of t.players) {
        if (!p.isOut && wasOut.has(p.id)) p.walkTo(this.court.midX + dir * CONFIG.REVIVE_RETURN_D * m, p.y, CONFIG.OUT_WALK_MS);
      }
    }
  }

  setDebug(on) {
    this.debugOn = on;
    this.courtView.setDebug(on);
  }
}
