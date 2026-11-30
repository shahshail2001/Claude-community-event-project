import { CONFIG, courtGeometry, statFactor } from '../config.js';

// Pure struggle maths (§9), no Phaser — easy to unit-check.
export function holdersStrength(strengths, perfect = false, c = CONFIG) {
  if (!strengths.length) return 0;
  const sum = strengths.reduce((s, x) => s + x / 10, 0) * (perfect ? c.PERFECT_STRENGTH_MULT : 1);
  return sum * (1 + c.HOLDER_GROUP_BONUS * (strengths.length - 1));
}

// Taps per second the raider needs just to hold the meter level.
export function tapsToBreakEven(holderStrengths, raiderStrength, c = CONFIG) {
  return (c.HOLD_DRAIN * holdersStrength(holderStrengths, false, c)) / (c.PULL_PER_TAP * statFactor(raiderStrength, c));
}

// Start value: closer to the midline = higher.
export function startMeter(distToMidPx, c = CONFIG, geo = courtGeometry(c)) {
  const half = geo.width / 2;
  const t = Math.min(1, Math.max(0, distToMidPx / half));
  return c.STRUGGLE_START_NEAR + (c.STRUGGLE_START_FAR - c.STRUGGLE_START_NEAR) * t;
}

// Tug-of-war when the raider is held (§9). Meter 0 = tackled, 100 = raider touches the midline.
export default class StruggleSystem {
  constructor() {
    this.active = false;
    this.geo = courtGeometry();
  }

  // raider: Raider, holder: Defender, opts: { perfect }
  start(raider, holder, { perfect = false } = {}) {
    this.active = true;
    this.raider = raider;
    this.holders = [];
    this.perfect = perfect;
    this.dirToMid = raider.enemySide === 'right' ? -1 : 1;  // midline is this way from the raider
    const dist = Math.abs(raider.x - this.geo.midX);
    this.meter = Math.max(1, startMeter(dist) - (perfect ? CONFIG.PERFECT_METER_BONUS : 0));
    // Map meter → x so the start position matches the start value; meter 100 = midline.
    const maxDepth = this.geo.width / 2 - CONFIG.PLAYER_RADIUS;
    this.depthAtZero = Math.min(maxDepth, dist / (1 - this.meter / 100));
    this.y = raider.y;
    this.addHolder(holder);
    // Chain partners join instantly (§9) — only a partner who is still linked and in play.
    const p = holder.chainPartner;
    if (p && p.chainPartner === holder && p.state !== 'OUT' && (p.state === 'CHAIN' || p.followLeader === holder)) this.addHolder(p);
  }

  addHolder(defender) {
    if (!this.active || this.holders.includes(defender)) return;
    defender.state = 'HOLDING';
    defender.player.stop();
    this.holders.push(defender);
    this.offsets = this.holders.map((h) => ({ x: h.x - this.raider.x, y: h.y - this.raider.y }));
  }

  strength() {
    return holdersStrength(this.holders.map((h) => h.player.stats.strength), this.perfect);
  }

  // pullTaps: raider's taps toward the midline this frame. holdTaps: human holder's taps away from it.
  // Returns 'escaped' | 'tackled' | null.
  update(dtS, pullTaps, holdTaps) {
    if (!this.active) return null;
    const raiderFactor = statFactor(this.raider.player.stats.strength);
    this.meter -= CONFIG.HOLD_DRAIN * this.strength() * dtS;
    this.meter += pullTaps * CONFIG.PULL_PER_TAP * raiderFactor;
    this.meter -= holdTaps * CONFIG.HOLD_PER_TAP;
    this.meter = Math.max(0, Math.min(100, this.meter));
    this.slide();
    if (this.meter >= 100) return 'escaped';
    if (this.meter <= 0 || this.raider.breath <= 0) return 'tackled';
    return null;
  }

  // Raider + holders slide together toward / away from the midline.
  slide() {
    const depth = (1 - this.meter / 100) * this.depthAtZero;
    const x = this.geo.midX - this.dirToMid * depth;
    this.raider.player.setPosition(x, this.y);
    this.holders.forEach((h, i) => {
      const o = this.offsets[i];
      h.player.setPosition(x + o.x, this.y + o.y);
    });
  }

  end() {
    this.active = false;
  }
}
