import { CONFIG, courtGeometry } from '../config.js';

export const DSTATE = {
  HOLD: 'HOLD', STALK: 'STALK', RETREAT: 'RETREAT', ATTACK: 'ATTACK',
  CHAIN: 'CHAIN', HOLDING: 'HOLDING', OUT: 'OUT', HUMAN: 'HUMAN',
};

// Defending behaviour attached to a Player for one raid (human- or AI-controlled).
// `home` is the formation slot (px) the defender returns to.
export default class Defender {
  constructor(player, side, home, difficulty) {
    this.player = player;
    this.side = side;
    this.home = { ...home };
    this.geo = courtGeometry();
    this.state = DSTATE.HOLD;
    this.timerMs = 0;        // time left in RETREAT / ATTACK / stun
    this.stunMs = 0;
    this.chainPartner = null;
    this.humanControlled = false;

    // Personality (§10): from stats + difficulty
    const s = player.stats;
    this.aggression = (CONFIG.AGGRESSION_BASE + s.tackleSkill / 20) * difficulty.aggression;
    this.reactionDelayMs = difficulty.reactionMs * (1 - CONFIG.REACTION_AGILITY * (s.agility - CONFIG.REACTION_AGILITY_PIVOT));
    this.decideInMs = this.reactionDelayMs * Math.random();
  }

  get x() { return this.player.x; }
  get y() { return this.player.y; }
  get id() { return this.player.id; }

  speed(mult = 1) {
    return this.player.moveSpeed(CONFIG.DEFENDER_SPEED) * mult;
  }

  // Move toward a point at `mult` × own speed; stops when close.
  moveToward(x, y, mult = 1) {
    const dx = x - this.x;
    const dy = y - this.y;
    const d = Math.hypot(dx, dy);
    const v = this.speed(mult);
    if (d < CONFIG.ARRIVE_PX) { this.player.stop(); return; }
    const s = Math.min(v, d * CONFIG.ARRIVE_EASE); // ease in near the target
    this.player.setVelocity((dx / d) * s, (dy / d) * s);
  }

  // Human control: raw direction, no safety clamp (stepping out is the human's problem).
  moveDir(mx, my) {
    const v = this.speed();
    this.player.setVelocity(mx * v, my * v);
  }

  // Keep AI targets inside the own half, away from the midline and the boundary.
  clampSafe(x, y) {
    const g = this.geo;
    const r = CONFIG.PLAYER_RADIUS + CONFIG.AI_EDGE_MARGIN;
    const midGap = CONFIG.AI_MIDLINE_MARGIN + CONFIG.PLAYER_RADIUS;
    const minX = this.side === 'left' ? g.left + r : g.midX + midGap;
    const maxX = this.side === 'left' ? g.midX - midGap : g.right - r;
    return {
      x: Math.min(maxX, Math.max(minX, x)),
      y: Math.min(g.bottom - r, Math.max(g.top + r, y)),
    };
  }
}
