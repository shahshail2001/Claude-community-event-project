import { CONFIG, isPastBaulk } from '../config.js';
import { DSTATE } from '../entities/Defender.js';
import { RAID } from './RaidManager.js';

// Drives the AI defenders of one team during a raid (§10):
// HOLD → STALK → ATTACK / CHAIN / RETREAT → HOLDING → OUT.
// Human-controlled defenders are skipped.
export default class DefenderAI {
  constructor(difficulty) {
    this.difficulty = difficulty;
  }

  // defenders: Defender[] (on court, not fouled). raid: RaidManager. inPlay: raid clock running.
  update(dtS, defenders, raid, inPlay) {
    const raider = raid.raider;
    const ms = dtS * 1000;
    for (const d of defenders) {
      if (d.humanControlled || d.state === DSTATE.HOLDING || d.state === DSTATE.OUT) continue;
      if (!inPlay || !raider) { d.player.stop(); continue; }
      d.stunMs = Math.max(0, d.stunMs - ms);
      if (d.stunMs > 0) { d.player.stop(); continue; }
      d.timerMs = Math.max(0, d.timerMs - ms);
      if (raid.state === RAID.STRUGGLE) { this.helpHold(d, raid); continue; }
      if (d.followLeader) { this.follow(d); continue; }
      this.think(d, defenders, raid, ms);
      this.act(d, raid);
    }
  }

  think(d, team, raid, ms) {
    // An AI chain only lasts for its attack: once a defender stops chaining, let go of the partner.
    if (d.chainPartner && !d.followLeader && d.state !== DSTATE.CHAIN) this.breakChain(d);
    const r = raid.raider;
    const gap = d.player.gapTo(r.player);
    const raiderInOurHalf = r.isInEnemyHalf();

    // Ongoing timed states run out first.
    if (d.state === DSTATE.RETREAT && d.timerMs > 0) return;
    if ((d.state === DSTATE.ATTACK || d.state === DSTATE.CHAIN) && d.timerMs > 0 && raiderInOurHalf) return;

    // A lunge toward me inside the trigger gap → back off (avoid the tag).
    if (raiderInOurHalf && r.isLunging() && gap < CONFIG.RETREAT_TRIGGER_GAP) {
      const tx = (d.x - r.x) / (gap + 2 * CONFIG.PLAYER_RADIUS);
      const ty = (d.y - r.y) / (gap + 2 * CONFIG.PLAYER_RADIUS);
      if (r.lungeDir.x * tx + r.lungeDir.y * ty > CONFIG.RETREAT_DOT) {
        d.state = DSTATE.RETREAT;
        d.timerMs = CONFIG.RETREAT_MS;
        return;
      }
    }

    if (!raiderInOurHalf) { d.state = DSTATE.HOLD; return; }

    // Decisions only every AI_DECISION_MS + reaction delay.
    d.decideInMs -= ms;
    if (d.decideInMs > 0) {
      if (d.state === DSTATE.ATTACK || d.state === DSTATE.CHAIN) d.state = DSTATE.STALK;
      return;
    }
    d.decideInMs = CONFIG.AI_DECISION_MS + d.reactionDelayMs;

    if (gap < CONFIG.ATTACK_RANGE && this.wantsToAttack(d, team, r, gap)) {
      this.startAttack(d, team);
      return;
    }
    const stalk = isPastBaulk(r.x, d.side) && gap < CONFIG.STALK_RADIUS;
    d.state = stalk ? DSTATE.STALK : DSTATE.HOLD;
  }

  // §10 ATTACK triggers.
  wantsToAttack(d, team, r, gap) {
    const toMe = { x: d.x - r.x, y: d.y - r.y };
    const len = Math.hypot(toMe.x, toMe.y) || 1;
    const facingDot = (r.facing.x * toMe.x + r.facing.y * toMe.y) / len;
    const backTurned = facingDot < CONFIG.ATTACK_BACK_TURNED_DOT;
    const lowBreath = r.breath < CONFIG.ATTACK_BREATH;
    const support = team.filter((o) => o !== d && o.state !== DSTATE.OUT && o.player.gapTo(r.player) < CONFIG.SUPPORT_RANGE).length;
    const roll = Math.random() < CONFIG.ATTACK_ROLL * d.aggression;
    return backTurned || lowBreath || support >= CONFIG.SUPPORT_NEEDED || roll;
  }

  startAttack(d, team) {
    d.state = DSTATE.ATTACK;
    d.timerMs = CONFIG.ATTACK_MAX_MS;
    if (Math.random() >= this.difficulty.chainChance) return;
    // CHAIN: nearest free teammate links up and attacks together.
    const partner = team
      .filter((o) => o !== d && !o.humanControlled && [DSTATE.HOLD, DSTATE.STALK].includes(o.state))
      .sort((a, b) => a.player.distanceTo(d.player) - b.player.distanceTo(d.player))[0];
    if (!partner) return;
    d.state = DSTATE.CHAIN;
    partner.state = DSTATE.CHAIN;
    partner.timerMs = CONFIG.ATTACK_MAX_MS;
    d.chainPartner = partner;
    partner.chainPartner = d;
  }

  breakChain(d) {
    const p = d.chainPartner;
    d.chainPartner = null;
    if (!p || p.humanControlled || p.followLeader) return;
    p.chainPartner = null;
    if (p.state === DSTATE.CHAIN) p.state = DSTATE.HOLD;
  }

  act(d, raid) {
    const r = raid.raider;
    const R = 2 * CONFIG.PLAYER_RADIUS;
    switch (d.state) {
      case DSTATE.HOLD: {
        const t = d.clampSafe(d.home.x, d.home.y + (r.y - d.home.y) * CONFIG.HOLD_MIRROR);
        d.moveToward(t.x, t.y);
        break;
      }
      case DSTATE.STALK: {
        // Close in but keep SAFE_GAP between bodies.
        const dist = d.player.distanceTo(r.player) || 1;
        const keep = R + CONFIG.SAFE_GAP;
        const t = d.clampSafe(r.x + ((d.x - r.x) / dist) * keep, r.y + ((d.y - r.y) / dist) * keep);
        d.moveToward(t.x, t.y);
        break;
      }
      case DSTATE.RETREAT: {
        const dist = d.player.distanceTo(r.player) || 1;
        const t = d.clampSafe(d.x + ((d.x - r.x) / dist) * CONFIG.SAFE_GAP, d.y + ((d.y - r.y) / dist) * CONFIG.SAFE_GAP);
        d.moveToward(t.x, t.y, CONFIG.ATTACK_SPEED_MULT);
        break;
      }
      case DSTATE.ATTACK:
      case DSTATE.CHAIN: {
        if (d.player.gapTo(r.player) <= CONFIG.GRAB_RANGE) {
          this.tryGrab(d, raid);
          return;
        }
        d.moveToward(r.x, r.y, CONFIG.ATTACK_SPEED_MULT);
        break;
      }
      default:
        d.player.stop();
    }
  }

  // Chain partner of the human defender: stays linked beside the leader (§8 CHAIN).
  follow(d) {
    const L = d.followLeader;
    const side = Math.sign(d.y - L.y) || 1;
    const t = d.clampSafe(L.x, L.y + side * (2 * CONFIG.PLAYER_RADIUS + CONFIG.CHAIN_SIDE_GAP));
    d.moveToward(t.x, t.y, CONFIG.ATTACK_SPEED_MULT);
  }

  // During a struggle, free defenders nearby rush in and join the hold; the rest hold position.
  helpHold(d, raid) {
    const r = raid.raider;
    const gap = d.player.gapTo(r.player);
    if (raid.escaping || gap > CONFIG.STRUGGLE_JOIN_RANGE) {
      const t = d.clampSafe(d.home.x, d.home.y);
      d.moveToward(t.x, t.y);
      return;
    }
    if (gap <= CONFIG.GRAB_RANGE) { raid.joinStruggle(d); return; }
    const t = d.clampSafe(r.x, r.y);
    d.moveToward(t.x, t.y, CONFIG.ATTACK_SPEED_MULT);
  }

  tryGrab(d, raid) {
    const r = raid.raider;
    let p = CONFIG.GRAB_BASE + (d.player.stats.tackleSkill - r.player.stats.agility) * CONFIG.GRAB_SKILL;
    if (r.isLunging()) p -= CONFIG.GRAB_LUNGE_PENALTY;
    if (d.state === DSTATE.CHAIN) p += CONFIG.GRAB_CHAIN_BONUS;
    p = Math.min(CONFIG.GRAB_MAX, Math.max(CONFIG.GRAB_MIN, p));
    if (Math.random() < p) {
      raid.grab(d);
    } else {
      d.state = DSTATE.HOLD;
      d.stunMs = CONFIG.GRAB_FAIL_STUN_MS;
      d.player.stop();
    }
  }
}
