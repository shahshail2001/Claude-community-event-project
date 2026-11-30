import { CONFIG, isOutOfBounds, isFullyPastBonus, sideOfX } from '../config.js';
import Raider from '../entities/Raider.js';
import { OUTCOME, isBonusAvailable } from './Rules.js';
import StruggleSystem from './StruggleSystem.js';

export const RAID = {
  READY: 'READY',       // players set, whistle about to blow
  APPROACH: 'APPROACH', // raid clock running, raider still in own half
  IN_RAID: 'IN_RAID',   // raider in the opponent's half
  STRUGGLE: 'STRUGGLE', // raider held by defenders
  RESOLVE: 'RESOLVE',   // raid over, result being shown
};

// Reasons a raider is out without being tackled (§7).
export const RAIDER_OUT = {
  CHANT: 'Stopped chanting',
  BREATH: 'Out of breath',
  CLOCK: 'Raid time up',
  BOUNDARY: 'Stepped out',
};

// One raid at a time: state machine, raid clock and the raider-out checks.
// The scene supplies the intent each frame and receives the result via onResolve(result).
export default class RaidManager {
  constructor(scene) {
    this.scene = scene;
    this.state = null;
    this.raider = null;
    this.struggle = new StruggleSystem();
  }

  // opts: { raidingTeam, defendingTeam, raiderPlayer, isDoOrDie, onResolve }
  start(opts) {
    this.opts = opts;
    this.raider = new Raider(opts.raiderPlayer, opts.raidingTeam.side);
    this.clockS = CONFIG.RAID_SECONDS;
    this.readyMs = CONFIG.READY_MS;
    this.noChantMs = 0;
    this.result = null;
    this.tagged = [];      // defender ids, in the order they were touched
    this.fouls = [];       // defender ids who stepped out / crossed the midline
    this.holders = [];     // filled by the struggle (Step 7)
    this.bonus = false;
    this.attackY = null;   // where the raid attacked: y of the first tag, else of the deepest point
    this.maxDepth = -1;
    this.isDoOrDie = Boolean(opts.isDoOrDie);
    this.escaping = false;
    this.holdTaps = 0;     // human holder's mash, added by the scene each frame
    this.struggle.end();
    this.state = RAID.READY;
  }

  // Defenders still able to play this raid (on court and not fouled).
  activeDefenders() {
    return this.opts.defendingTeam.players.filter((p) => !p.isOut && !this.fouls.includes(p.id));
  }

  isTagged(player) {
    return this.tagged.includes(player.id);
  }

  // Tag when the gap between bodies is within TAG_RANGE (+ toe touch while lunging).
  tagReach() {
    return CONFIG.TAG_RANGE + (this.raider.isLunging() ? CONFIG.LUNGE_REACH : 0);
  }

  isActive() {
    return this.state === RAID.APPROACH || this.state === RAID.IN_RAID || this.state === RAID.STRUGGLE;
  }

  update(dtS, intent) {
    if (!this.state || this.state === RAID.RESOLVE) return;

    if (this.state === RAID.READY) {
      this.raider.player.stop();
      this.readyMs -= dtS * 1000;
      if (this.readyMs <= 0) this.state = RAID.APPROACH;
      return;
    }

    if (this.state === RAID.STRUGGLE) return this.updateStruggle(dtS, intent);

    this.clockS = Math.max(0, this.clockS - dtS);
    this.raider.update(dtS, intent);
    const r = this.raider;

    this.checkDefenderFouls();
    if (isOutOfBounds(r.x, r.y)) return this.raiderOut(RAIDER_OUT.BOUNDARY);

    if (this.state === RAID.APPROACH) {
      if (r.isInEnemyHalf()) this.state = RAID.IN_RAID;
      // Never crossed before the clock ran out: nothing happened → empty raid.
      else if (this.clockS === 0) return this.finish({ outcome: OUTCOME.SAFE, reason: 'Never crossed' });
      return;
    }

    if (this.state === RAID.IN_RAID) {
      if (!r.isInEnemyHalf()) return this.finish({ outcome: OUTCOME.SAFE, reason: 'Back safely' });
      this.checkTags();
      this.checkBonus();
      const depth = Math.abs(r.x - r.geo.midX);
      if (!this.tagged.length && depth > this.maxDepth) { this.maxDepth = depth; this.attackY = r.y; }
      this.noChantMs = r.chanting ? 0 : this.noChantMs + dtS * 1000;
      if (this.noChantMs > CONFIG.CHANT_GRACE_MS) return this.raiderOut(RAIDER_OUT.CHANT);
      if (r.breath <= 0) return this.raiderOut(RAIDER_OUT.BREATH);
      if (this.clockS === 0) return this.raiderOut(RAIDER_OUT.CLOCK);
    }
  }

  checkTags() {
    const reach = this.tagReach();
    for (const d of this.activeDefenders()) {
      if (!this.isTagged(d) && this.raider.player.gapTo(d) <= reach) {
        if (!this.tagged.length) this.attackY = this.raider.y;
        this.tagged.push(d.id);
        this.opts.onTag?.(d);
      }
    }
  }

  // §7: bonus when the raider's whole body crosses the bonus line with 6+ defenders on court.
  checkBonus() {
    if (this.bonus) return;
    const r = this.raider;
    if (isFullyPastBonus(r.x, CONFIG.PLAYER_RADIUS, r.enemySide) && isBonusAvailable(this.activeDefenders().length)) {
      this.bonus = true;
    }
  }

  // §7: a defender is out (+1 raiders) for stepping outside the boundary or crossing the midline.
  checkDefenderFouls() {
    const homeSide = this.opts.defendingTeam.side;
    const held = new Set(this.struggle.active ? this.struggle.holders.map((h) => h.player) : []);
    for (const d of this.activeDefenders()) {
      if (held.has(d)) continue;
      if (isOutOfBounds(d.x, d.y) || sideOfX(d.x) !== homeSide) {
        this.fouls.push(d.id);
        d.stop();
        this.opts.onFoul?.(d);
      }
    }
  }

  // A defender got hold of the raider in the defenders' half → struggle (§9).
  grab(defender, { perfect = false } = {}) {
    if (this.state !== RAID.IN_RAID) return false;
    this.state = RAID.STRUGGLE;
    this.raider.frozen = true;
    this.raider.lungeLeftMs = 0;
    this.struggle.start(this.raider, defender, { perfect });
    this.opts.onStruggleStart?.(defender, perfect);
    return true;
  }

  // Another defender reached the raider during the struggle.
  joinStruggle(defender) {
    if (this.state === RAID.STRUGGLE && !this.escaping) this.struggle.addHolder(defender);
  }

  updateStruggle(dtS, intent) {
    if (this.escaping) return; // slow-motion: waiting for the scene to call escapeDone()
    this.clockS = Math.max(0, this.clockS - dtS);
    this.checkDefenderFouls();
    this.raider.update(dtS, { chant: intent.chant, mx: 0, my: 0 });
    this.noChantMs = this.raider.chanting ? 0 : this.noChantMs + dtS * 1000;

    const towardMid = this.raider.ownSide === 'left' ? 'left' : 'right';
    const pull = (intent.taps?.[towardMid] ?? 0) * (intent.pullMult ?? 1);
    const hold = this.holdTaps;
    this.holdTaps = 0;
    const res = this.struggle.update(dtS, pull, hold);

    const holders = this.struggle.holders;
    const tackle = (reason) => {
      this.struggle.end();
      this.holders = holders.map((h) => h.id);
      this.finish({ outcome: OUTCOME.TACKLED, reason, defendersAtTackle: this.activeDefenders().length });
    };
    if (this.noChantMs > CONFIG.CHANT_GRACE_MS) return tackle('Stopped chanting in the hold');
    if (res === 'tackled') return tackle(`Tackled by ${holders.map((h) => h.player.name).join(' + ')}`);
    if (this.clockS === 0) return tackle('Held until time ran out');
    if (res === 'escaped') {
      this.escaping = true;
      this.holders = holders.map((h) => h.id);
      this.opts.onEscape?.(() => this.escapeDone());
    }
  }

  escapeDone() {
    this.struggle.end();
    this.raider.frozen = false;
    const n = this.holders.length;
    this.finish({ outcome: OUTCOME.ESCAPED, reason: `Dragged ${n} defender${n > 1 ? 's' : ''} to the midline` });
  }

  raiderOut(reason) {
    this.finish({ outcome: OUTCOME.RAIDER_OUT, reason });
  }

  finish(partial) {
    this.state = RAID.RESOLVE;
    this.raider.player.stop();
    this.result = {
      ...partial,
      raiderId: this.raider.player.id,
      raidingTeamId: this.opts.raidingTeam.team.id,
      defendingTeamId: this.opts.defendingTeam.team.id,
      breathLeft: this.raider.breath,
      clockLeft: this.clockS,
      tagged: [...this.tagged],
      fouls: [...this.fouls],
      holders: [...this.holders],
      bonus: this.bonus,
      isDoOrDie: this.isDoOrDie,
      attackY: this.attackY ?? this.raider.y,
      raiderSide: this.raider.ownSide,
      defendersAtTackle: partial.defendersAtTackle ?? this.activeDefenders().length,
    };
    this.opts.onResolve(this.result);
  }
}
