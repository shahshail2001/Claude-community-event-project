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
import { confetti } from '../ui/Art.js';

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
    // One controller per human team: solo (1P) or P1 / P2 key sets (Local 2-Player, §8).
    const twoP = this.setup.mode === 'twoPlayer';
    this.controllers = twoP
      ? { [this.setup.humanTeamId]: new InputManager(this, 'p1'), [this.setup.aiTeamId]: new InputManager(this, 'p2') }
      : { [this.setup.humanTeamId]: new InputManager(this, 'solo') };
    this.input1 = this.controllers[this.setup.humanTeamId]; // touch controls plug into this one
    this.practice = this.setup.mode === 'practice' ? { raids: 0, points: 0 } : null;
    this.raid = new RaidManager(this);
    this.defenderAI = new DefenderAI(this.difficulty);
    this.raiderAI = new RaiderAI(this.difficulty);
    this.humanDefence = new HumanDefence(this);
    this.panel = new RaiderSelectPanel(this);

    const kb = this.input.keyboard;
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.BACKTICK).on('down', () => this.setDebug(!this.debugOn));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.ESC).on('down', () => this.pauseMatch());
    this.setDebug(this.debugOn);

    this.createFx();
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
    const intents = Object.fromEntries(Object.entries(this.controllers).map(([id, c]) => [id, c.read()]));
    if (this.betweenRaids) return;
    const raidingId = this.raid.opts?.raidingTeam.team.id;
    const defendingId = this.raid.opts?.defendingTeam.team.id;

    // Touch PULL/HOLD taps count toward the midline (raiding) or away from it (defending).
    const rs = this.raid.raider?.ownSide;
    this.input1.mashDir = !rs ? null : this.isHumanRaid() ? rs : otherSide(rs);
    let raidIntent = { ...(intents[raidingId] ?? {}), pullMult: CONFIG.HUMAN_PULL_MULT };
    if (this.raid.raider && !this.isHumanRaid()) raidIntent = this.raiderAI.update(dtS, this.raid, this.defenders);
    if (this.raid.raider && intents[defendingId]) this.humanDefence.update(dtS, intents[defendingId]);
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

  syncViews(time, delta) {
    const dtS = Math.min(delta ?? 0, CONFIG.MAX_DT_MS) / 1000;
    for (const t of Object.values(this.teams)) for (const p of t.players) p.syncView(dtS);
    this.updateFx(time ?? 0, dtS * this.timeScale);
  }

  // ── Juice (§14): dust, raider glow, floating +1, shake, confetti ──

  createFx() {
    const F = CONFIG.FX;
    const A = CONFIG.ART;
    this.dust = this.textures.exists('dust')
      ? this.add.particles(0, 0, 'dust', {
        lifespan: F.dustLifespan, speed: { min: F.dustSpeed[0], max: F.dustSpeed[1] },
        scale: { start: F.dustScale[0], end: F.dustScale[1] }, alpha: { start: F.dustAlpha[0], end: F.dustAlpha[1] },
        emitting: false,
      }).setDepth(CONFIG.DEPTH.PLAYERS - 1)
      : null;
    this.glow = this.textures.exists('glow')
      ? this.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(A.glowColor)
        .setDepth(CONFIG.DEPTH.PLAYERS - 1).setVisible(false)
      : null;
    this.dustAcc = new Map();
    this.wasLunging = false;
  }

  updateFx(time, dtS) {
    const F = CONFIG.FX;
    const A = CONFIG.ART;
    const r = this.activeRaider();
    if (this.glow) {
      this.glow.setVisible(Boolean(r));
      if (r) {
        const pulse = 1 + A.glowPulse * Math.sin((time / 1000) * Math.PI * 2 * A.glowPulseHz);
        this.glow.setPosition(r.x, r.y).setScale(pulse).setAlpha(A.glowAlpha);
      }
    }
    if (!this.dust || this.betweenRaids) return;
    for (const t of Object.values(this.teams)) {
      for (const p of t.players) {
        const v = p.body.velocity;
        if (p.isOut || Math.hypot(v.x, v.y) < F.dustMinSpeed) continue;
        const acc = (this.dustAcc.get(p) ?? 0) + F.dustPerSec * dtS;
        const n = Math.floor(acc);
        this.dustAcc.set(p, acc - n);
        if (n) this.dust.emitParticleAt(p.x, p.y + CONFIG.PLAYER_RADIUS * 0.6, n);
      }
    }
    const lunging = Boolean(r?.isLunging());
    if (lunging && !this.wasLunging) this.dust.emitParticleAt(r.x, r.y, F.lungeDust);
    this.wasLunging = lunging;
  }

  floatText(str, x, y, color = CONFIG.FX.plusColor) {
    const F = CONFIG.FX;
    const t = this.add.text(x, y - CONFIG.PLAYER_RADIUS, str, {
      fontFamily: CONFIG.FONT, fontStyle: 'bold', fontSize: F.plusSize, color,
    }).setOrigin(0.5).setStroke('#000000', 5).setDepth(CONFIG.DEPTH.DEBUG);
    this.tweens.add({ targets: t, y: t.y - F.plusRise, alpha: 0, duration: F.plusMs, onComplete: () => t.destroy() });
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
    return Boolean(teamState && this.controllers[teamState.team.id]);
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
    if (this.practice) this.resetForPractice();
    const raiding = this.teams[this.practice ? this.humanTeamId : this.manager.nextRaiderId];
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
    player.face(raiding.side === 'left' ? 0 : Math.PI);
    for (const h of homes) h.player.face(defending.side === 'left' ? 0 : Math.PI);
    raiding.lastRaiderId = player.id;
    this.input1.clear();

    const fade = (p) => p.setAlpha(CONFIG.TAGGED_ALPHA);
    const tag = (p) => { fade(p); this.floatText('+1', p.x, p.y); };
    const foul = (p) => {
      fade(p);
      this.floatText('+1', p.x, p.y);
      const d = this.defenders.find((x) => x.player === p);
      if (d) d.state = DSTATE.OUT;
    };
    this.raid.start({
      raidingTeam: raiding, defendingTeam: defending, raiderPlayer: player,
      isDoOrDie: isDoOrDie(raiding.emptyStreak),
      onTag: tag, onFoul: foul,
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
    if (result.outcome === OUTCOME.TACKLED) this.cameras.main.shake(CONFIG.FX.shakeMs, CONFIG.FX.shakeIntensity);
    if (res.allOut.length) confetti(this);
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

  // Practice: Raid Challenge (§3) — every raid is the human's, always against all 7 defenders.
  resetForPractice() {
    for (const t of Object.values(this.teams)) {
      t.outQueue = [];
      for (const p of t.players) p.isOut = false;
    }
  }

  finishPractice() {
    const { points } = this.practice;
    let best = 0;
    try { best = Number(localStorage.getItem(CONFIG.PRACTICE_BEST_KEY)) || 0; } catch { best = 0; }
    const newBest = points > best;
    if (newBest) { try { localStorage.setItem(CONFIG.PRACTICE_BEST_KEY, String(points)); } catch { /* storage off */ } }
    this.scene.start('FullTimeScene', {
      teams: this.teamSummary(), winnerId: this.humanTeamId, humanTeamId: this.humanTeamId, setup: this.setup,
      golden: 0, stats: this.stats.summary(),
      practice: { points, raids: this.practice.raids, best: Math.max(best, points), newBest },
    });
  }

  afterRaid(res) {
    if (this.practice) {
      this.practice.raids += 1;
      this.practice.points += res.points[this.humanTeamId];
      return this.practice.raids >= CONFIG.PRACTICE_RAIDS ? this.finishPractice() : this.startNextRaid();
    }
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
      twoPlayer: this.setup.mode === 'twoPlayer',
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
    const humanRaiding = this.setup.mode === 'twoPlayer' || result.raidingTeamId === this.humanTeamId;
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
