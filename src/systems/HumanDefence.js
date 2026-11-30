import { CONFIG } from '../config.js';
import { DSTATE } from '../entities/Defender.js';
import { RAID } from './RaidManager.js';

// Human defending controls (§8): one highlighted defender, Q/TAB switch, auto-switch to the nearest,
// J grab with a PERFECT window, K chain partner, mash away from the midline in a struggle.
// The other defenders stay with DefenderAI.
export default class HumanDefence {
  constructor(scene) {
    this.scene = scene;
    this.reset([], null);
  }

  reset(defenders, raid) {
    this.defenders = defenders;
    this.raid = raid;
    this.controlled = null;
    this.idleMs = 0;
    this.whiffMs = 0;
    this.grabRangeSince = null;
    this.gameMs = 0;
  }

  free() {
    return this.defenders.filter((d) => d.state !== DSTATE.OUT && d.state !== DSTATE.HOLDING);
  }

  nearest() {
    const r = this.raid?.raider;
    const free = this.free();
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

  autoSwitchOn() {
    return this.scene.registry.get('autoSwitch') ?? CONFIG.AUTO_SWITCH;
  }

  update(dtS, intent) {
    const raid = this.raid;
    const ms = dtS * 1000;
    this.gameMs += ms;
    this.whiffMs = Math.max(0, this.whiffMs - ms);
    if (!raid?.isActive()) { this.controlled?.player.stop(); return; }

    const c0 = this.controlled;
    const invalid = !c0 || c0.state === DSTATE.OUT || (c0.state === DSTATE.HOLDING && raid.state !== RAID.STRUGGLE);
    const moving = intent.mx !== 0 || intent.my !== 0;
    this.idleMs = moving ? 0 : this.idleMs + ms;
    if (intent.switch) {
      const free = this.free();
      const i = free.indexOf(c0);
      this.setControlled(free[(i + 1) % free.length] ?? null);
    } else if (invalid || (this.autoSwitchOn() && this.idleMs >= CONFIG.AUTO_SWITCH_IDLE_MS
      && raid.state === RAID.IN_RAID && c0?.state === DSTATE.HUMAN && !c0.chainPartner)) {
      const n = this.nearest();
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
        if (raid.grab(c, { perfect }) && perfect) this.scene.flashText('PERFECT!', c.x, c.y);
      } else {
        this.whiffMs = CONFIG.GRAB_WHIFF_MS;
      }
    }

    // K: nearest free teammate links hands and follows (press again to let go).
    if (intent.chain) {
      if (c.chainPartner) this.unlinkChain();
      else {
        const p = this.free().filter((d) => d !== c)
          .sort((a, b) => a.player.distanceTo(c.player) - b.player.distanceTo(c.player))[0];
        if (p) { c.chainPartner = p; p.chainPartner = c; p.followLeader = c; p.state = DSTATE.CHAIN; }
      }
    }
  }
}
