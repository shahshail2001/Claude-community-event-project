import { CONFIG } from '../config.js';

// Rule-based team decisions for the computer team (§10).
// raider: best available raidSkill weighted by stamina; Do-or-Die → best raider.
export function pickRaider(players, isDoOrDie, c = CONFIG) {
  const onCourt = players.filter((p) => !p.isOut);
  if (!onCourt.length) return null;
  const w = c.TEAM_AI_STAMINA_WEIGHT;
  const score = (p) => (isDoOrDie
    ? p.stats.raidSkill
    : p.stats.raidSkill * (1 - w + w * (p.stamina / c.STAMINA_MAX)));
  return onCourt.slice().sort((a, b) => score(b) - score(a))[0];
}

// formation: fast opponent raider or few defenders left → deep_corners; else standard.
export function pickFormation(defendersOnCourt, opponentRaider, c = CONFIG) {
  if (opponentRaider && opponentRaider.stats.speed >= c.FAST_RAIDER_SPEED) return 'deep_corners';
  if (defendersOnCourt <= c.FEW_DEFENDERS) return 'deep_corners';
  return 'standard';
}

// Human rotation: next on-court player after the last raider, raiders first (sorted by raidSkill).
export function nextInRotation(players, lastRaiderId) {
  const order = players.slice().sort((a, b) => b.stats.raidSkill - a.stats.raidSkill);
  const start = lastRaiderId ? order.findIndex((p) => p.id === lastRaiderId) + 1 : 0;
  for (let i = 0; i < order.length; i++) {
    const p = order[(start + i) % order.length];
    if (!p.isOut) return p;
  }
  return null;
}
