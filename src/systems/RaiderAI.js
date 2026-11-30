import { CONFIG, courtGeometry, statFactor } from '../config.js';
import { RAID } from './RaidManager.js';

export const RSTATE = {
  APPROACH: 'APPROACH', PROBE: 'PROBE', FEINT: 'FEINT', STRIKE: 'STRIKE',
  RETREAT: 'RETREAT', BONUS_ATTEMPT: 'BONUS_ATTEMPT', STRUGGLE: 'STRUGGLE',
};

const rand = (a, b) => a + Math.random() * (b - a);

// Computer raider (§10). Produces the same intent shape as InputManager, so it plays by
// exactly the same rules as a human (same breath, chant, lunge cooldown).
export default class RaiderAI {
  constructor(difficulty) {
    this.difficulty = difficulty;
    this.geo = courtGeometry();
  }

  // Call at raid start.
  reset(raid) {
    const r = raid.raider;
    this.dir = r.enemySide === 'right' ? 1 : -1;       // +x into the enemy half
    this.state = RSTATE.APPROACH;
    this.timerMs = 0;
    this.target = null;
    this.tapAcc = 0;
    this.lungeNext = false;
    this.probeY = this.geo.top + this.geo.height / 2 + rand(-1, 1) * CONFIG.PX_PER_M;
  }

  // m from midline → x
  xAt(m) {
    return this.geo.midX + this.dir * m * CONFIG.PX_PER_M;
  }

  update(dtS, raid, defenders) {
    const r = raid.raider;
    const ms = dtS * 1000;
    this.timerMs -= ms;
    const intent = { mx: 0, my: 0, chant: true, lunge: false, taps: { up: 0, down: 0, left: 0, right: 0 } };
    if (!r) return intent;

    if (raid.state === RAID.STRUGGLE) {
      this.state = RSTATE.STRUGGLE;
      const tps = CONFIG.AI_PULL_TPS * statFactor(r.player.stats.strength) * this.difficulty.pull;
      this.tapAcc += tps * dtS;
      const n = Math.floor(this.tapAcc);
      this.tapAcc -= n;
      intent.taps[r.ownSide] = n; // own side = toward the midline
      return intent;
    }
    if (raid.state !== RAID.APPROACH && raid.state !== RAID.IN_RAID) return intent;

    const live = defenders.filter((d) => d.state !== 'OUT');
    this.checkRetreat(raid, live);

    switch (this.state) {
      case RSTATE.APPROACH: {
        const tx = this.xAt(CONFIG.AI_APPROACH_D);
        this.steer(intent, r, tx, this.probeY);
        if (Math.abs(r.x - tx) < CONFIG.PX_PER_M * CONFIG.AI_ARRIVE_M) this.startProbe();
        break;
      }
      case RSTATE.PROBE: {
        const amp = CONFIG.AI_PROBE_AMP * CONFIG.PX_PER_M;
        const y = this.probeY + Math.sin(this.timerMs / CONFIG.AI_PROBE_PERIOD_MS) * amp;
        this.steer(intent, r, this.xAt(CONFIG.AI_APPROACH_D), y);
        if (this.timerMs <= 0) this.decide(raid, live);
        break;
      }
      case RSTATE.FEINT: {
        const side = Math.sign(this.target.y - r.y) || 1;
        this.steer(intent, r, this.target.x, r.y - side * CONFIG.AI_FEINT_OFFSET * CONFIG.PX_PER_M);
        if (this.timerMs <= 0) { this.state = RSTATE.STRIKE; this.timerMs = CONFIG.AI_STRIKE_MAX_MS; }
        break;
      }
      case RSTATE.STRIKE: {
        const t = this.target;
        if (!t || t.state === 'OUT' || raid.isTagged(t.player) || this.timerMs <= 0) { this.state = RSTATE.RETREAT; break; }
        this.steer(intent, r, t.x, t.y);
        if (r.player.gapTo(t.player) <= CONFIG.AI_LUNGE_GAP) intent.lunge = true;
        break;
      }
      case RSTATE.BONUS_ATTEMPT: {
        const bx = this.dir > 0 ? this.geo.bonus.right : this.geo.bonus.left;
        this.steer(intent, r, bx + this.dir * (CONFIG.AI_BONUS_OVERSTEP * CONFIG.PX_PER_M + CONFIG.PLAYER_RADIUS), r.y);
        if (raid.bonus || this.timerMs <= 0) this.state = RSTATE.RETREAT;
        break;
      }
      case RSTATE.RETREAT: {
        // Head for the own half, sliding away from the nearest defender.
        const near = live.slice().sort((a, b) => a.player.distanceTo(r.player) - b.player.distanceTo(r.player))[0];
        const away = near ? Math.sign(r.y - near.y) * CONFIG.PX_PER_M : 0;
        this.steer(intent, r, this.geo.midX - this.dir * CONFIG.PX_PER_M, r.y + away);
        break;
      }
      default:
    }
    return intent;
  }

  startProbe() {
    this.state = RSTATE.PROBE;
    this.timerMs = rand(...CONFIG.AI_PROBE_MS);
  }

  checkRetreat(raid, live) {
    if (this.state === RSTATE.RETREAT || this.state === RSTATE.APPROACH) return;
    const r = raid.raider;
    const limit = raid.isDoOrDie ? CONFIG.AI_RETREAT_BREATH_DOD : CONFIG.AI_RETREAT_BREATH;
    const close = live.filter((d) => d.player.gapTo(r.player) < CONFIG.AI_DANGER_GAP).length;
    const distBack = Math.abs(r.x - this.geo.midX);
    const timeBack = distBack / r.player.moveSpeed(CONFIG.RAIDER_SPEED) + CONFIG.AI_CLOCK_MARGIN_S;
    const breathBack = (distBack / r.player.moveSpeed(CONFIG.RAIDER_SPEED)) / r.breathDurationS();
    const scored = raid.tagged.length > 0 || raid.bonus;
    // While striking he is committed: only breath, the clock or a crowd (one more than usual) pull him out.
    const striking = this.state === RSTATE.STRIKE;
    const danger = close >= CONFIG.AI_DANGER_COUNT + (striking ? 1 : 0);
    if (r.breath < limit || r.breath < breathBack + CONFIG.AI_BREATH_MARGIN || raid.clockS < timeBack
      || danger || (scored && !striking)) {
      this.state = RSTATE.RETREAT;
    }
  }

  // After probing: bonus, or pick a target (isolated / tired / out of position, preferably a corner).
  decide(raid, live) {
    const r = raid.raider;
    if (this.bonusOpen(raid, live) && Math.random() < CONFIG.AI_BONUS_CHANCE) {
      this.state = RSTATE.BONUS_ATTEMPT;
      this.timerMs = CONFIG.AI_STRIKE_MAX_MS;
      return;
    }
    const W = CONFIG.AI_TARGET_W;
    const m = CONFIG.PX_PER_M;
    let best = null;
    let bestScore = -Infinity;
    for (const d of live) {
      if (raid.isTagged(d.player)) continue;
      const others = live.filter((o) => o !== d);
      const iso = others.length ? Math.min(...others.map((o) => o.player.distanceTo(d.player))) / m : CONFIG.AI_ISOLATION_DEFAULT_M;
      const tired = 1 - d.player.stamina / CONFIG.STAMINA_MAX;
      const corner = d.player.role === 'corner' ? (raid.isDoOrDie ? W.cornerDoD : W.corner) : 0;
      const outOfPos = Math.hypot(d.x - d.home.x, d.y - d.home.y) / m;
      const near = r.player.distanceTo(d.player) / m;
      const score = W.isolation * iso + W.tired * tired + corner + W.outOfPos * outOfPos - W.near * near;
      if (score > bestScore) { bestScore = score; best = d; }
    }
    this.target = best;
    if (!best) { this.state = RSTATE.RETREAT; return; }
    if (Math.random() < CONFIG.AI_FEINT_CHANCE) {
      this.state = RSTATE.FEINT;
      this.timerMs = CONFIG.AI_FEINT_MS;
    } else {
      this.state = RSTATE.STRIKE;
      this.timerMs = CONFIG.AI_STRIKE_MAX_MS;
    }
  }

  // §10 BONUS_ATTEMPT: 6+ defenders and nobody near the bonus spot in front of the raider.
  bonusOpen(raid, live) {
    if (live.length < CONFIG.BONUS_MIN_DEFENDERS) return false;
    const r = raid.raider;
    const bx = this.dir > 0 ? this.geo.bonus.right : this.geo.bonus.left;
    return live.every((d) => Math.hypot(d.x - bx, d.y - r.y) - 2 * CONFIG.PLAYER_RADIUS > CONFIG.AI_BONUS_SAFE_GAP);
  }

  // Unit direction toward (x, y), kept inside the court.
  steer(intent, r, x, y) {
    const pad = CONFIG.PLAYER_RADIUS + CONFIG.AI_EDGE_MARGIN;
    const tx = Math.min(this.geo.right - pad, Math.max(this.geo.left + pad, x));
    const ty = Math.min(this.geo.bottom - pad, Math.max(this.geo.top + pad, y));
    const dx = tx - r.x;
    const dy = ty - r.y;
    const d = Math.hypot(dx, dy);
    if (d < CONFIG.AI_STEER_DEADZONE) return;
    intent.mx = dx / d;
    intent.my = dy / d;
  }
}
