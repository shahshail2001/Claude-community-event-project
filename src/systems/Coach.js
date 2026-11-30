// Offline half-time tips and match report (Step 14). Pure functions over Stats.summary().
// Picked by simple rules from the stats — no network, no API.

const total = (t) => t.raidPoints + t.tacklePoints + t.allOutPoints + t.otherPoints;
const mirror = { left: 'right', right: 'left', centre: 'centre' };
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const GENERIC = [
  'Keep holding SPACE in their half — letting go of the chant is an instant out.',
  'Rotate your raiders: a tired raider is slower and runs out of breath sooner.',
  'Use SHIFT for a quick toe touch, then turn for home — but each lunge costs breath.',
  'On defence, wait for the raider to turn his back, then press J — timing beats chasing.',
];

// Exactly 3 short, specific tips for the human team from first-half stats.
export function halfTimeTips(summary, humanId, aiId) {
  const me = summary.halves[1][humanId];
  const them = summary.halves[1][aiId];
  const tips = [];

  // Which side do my raids fail on?
  const worst = Object.entries(me.sides)
    .filter(([, s]) => s.raids >= 2 && s.failed / s.raids >= 0.5)
    .sort((a, b) => b[1].failed - a[1].failed)[0];
  if (worst) tips.push(`Your raids fail on the ${worst[0]} side (${worst[1].failed} of ${worst[1].raids}) — attack the other flank.`);

  if (me.empty >= 2) tips.push(`${plural(me.empty, 'empty raid')} so far — two in a row means Do-or-Die, so take a touch or the bonus.`);

  if (me.raids >= 3 && me.bonusPoints === 0) tips.push('No bonus points yet — with 6 or 7 defenders on court, step fully over the bonus line for a free point.');

  if (me.strugglesLost > me.strugglesWon) tips.push(`You lost ${me.strugglesLost} of ${me.strugglesLost + me.strugglesWon} struggles — mash faster toward the midline, or get out before two defenders close in.`);

  // Where do their raids come from? (their right is our left)
  const theirBest = Object.entries(them.sides).sort((a, b) => b[1].successful - a[1].successful)[0];
  if (theirBest && theirBest[1].successful >= 2) {
    tips.push(`Most of their points come at your ${mirror[theirBest[0]]} side — switch (Q) to a defender there early.`);
  }

  if (them.raidPoints > me.tacklePoints + 2) tips.push(`Their raiders took ${them.raidPoints} points — press J right as the raider comes in for a PERFECT hold, and K to chain.`);

  if (them.superTackles > 0) tips.push('They have super-tackled you — when they are down to 3 defenders, raid carefully and stay away from the corners.');

  for (const g of GENERIC) if (tips.length < 3 && !tips.includes(g)) tips.push(g);
  return tips.slice(0, 3);
}

// ~120-word newspaper-style report with a headline, filled from the stats.
export function matchReport(summary, teams, winnerId, golden = 0) {
  const W = teams.find((t) => t.id === winnerId);
  const L = teams.find((t) => t.id !== winnerId);
  const margin = W.score - L.score;
  const verb = golden ? 'win a Golden Raid thriller against' : margin >= 10 ? 'thrash' : margin >= 5 ? 'beat' : 'edge';
  const headline = `${W.name} ${verb} ${L.name} ${W.score}–${L.score}`;

  const h1 = summary.halves[1];
  const half = { [W.id]: total(h1[W.id]), [L.id]: total(h1[L.id]) };
  const ht = half[W.id] === half[L.id]
    ? `The sides were level ${half[W.id]}–${half[L.id]} at half time`
    : `${half[W.id] > half[L.id] ? W.name : L.name} led ${Math.max(half[W.id], half[L.id])}–${Math.min(half[W.id], half[L.id])} at the break`;

  const top = (id) => summary.top[id]?.find((p) => p.points > 0);
  const tw = top(W.id);
  const tl = top(L.id);
  const tw_ = summary.teams[W.id];
  const tl_ = summary.teams[L.id];

  const parts = [
    `${ht}, ${golden ? 'and nothing could separate them after two halves' : `but ${W.name} took control after the restart`} on a dusty mitti court.`,
    tw ? ` ${tw.name} led the way for ${W.name} with ${plural(tw.points, 'point')}` : ` ${W.name} won it as a team`,
    tl ? `, while ${tl.name} fought hard for ${L.name} with ${tl.points}.` : '.',
    ` The winners scored ${plural(tw_.raidPoints, 'raid point')} and ${plural(tw_.tacklePoints, 'tackle point')};`,
    ` ${L.name} replied with ${tl_.raidPoints} and ${tl_.tacklePoints}.`,
  ];
  const moments = summary.moments.filter((m) => !m.golden).slice(-3).map((m) => m.text);
  if (moments.length) parts.push(` Key moments: ${moments.join('; ')}.`);
  if (golden) parts.push(` The Golden Raid${golden > 1 ? `s went ${golden} rounds before ${W.name} broke the deadlock` : ` went to ${W.name}`}.`);
  if (tw_.superTackles + tl_.superTackles > 0) parts.push(` The crowd roared for ${plural(tw_.superTackles + tl_.superTackles, 'super tackle')}.`);
  parts.push(` ${margin <= 2 ? 'A finish to remember in the village.' : `${W.name} go home with the bragging rights.`}`);
  return { headline, body: parts.join('') };
}
