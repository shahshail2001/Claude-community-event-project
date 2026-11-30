import { CONFIG } from '../config.js';

// Pure kabaddi rules (CLAUDE.md §7). No Phaser, no scene state — plain data in, plain data out.
// Unit checks: tests/rules.test.js (run `npm test`).
//
// Rule calls where §7 is silent (each one is tested):
//  • Out order: defenders who stepped out / crossed the midline went out first (it happened
//    during the raid); tagged defenders, then struggle holders, go out when the raid ends.
//  • Bonus counts on a safe return, an escape and a tackle — not when the raider gets
//    themself out (chant, breath, clock, boundary).
//  • Revival: every point revives one player EXCEPT bonus points and all-out points
//    (so a super tackle's 2 points revive 2, a raider's own error revives 1 for the defence,
//    and a defender stepping out revives 1 for the raiders).
//  • Do-or-Die is satisfied by any point, a bonus point included. Failing it = raider out,
//    defence +1. The empty-raid count resets after any raid that isn't empty, and always
//    after a Do-or-Die raid.
//  • "Defenders on court" for bonus is read when the raider crosses the bonus line; for a super
//    tackle it is read when the tackle happens. Defenders who fouled earlier don't count.
//  • Revivals happen before the all-out check, so a team is all out only if nobody is left
//    after its own revivals.

export const OUTCOME = {
  SAFE: 'safe',             // raider back across the midline (no struggle)
  ESCAPED: 'escaped',       // raider dragged to the midline in a struggle
  TACKLED: 'tackled',       // defenders stopped the raider
  RAIDER_OUT: 'raider_out', // chant lost, breath out, clock out, stepped out
};

export function isBonusAvailable(defendersOnCourt, c = CONFIG) {
  return defendersOnCourt >= c.BONUS_MIN_DEFENDERS;
}

export function isSuperTackle(defendersOnCourt, c = CONFIG) {
  return defendersOnCourt <= c.SUPER_TACKLE_MAX_DEFENDERS;
}

export function tacklePoints(defendersOnCourt, c = CONFIG) {
  return isSuperTackle(defendersOnCourt, c) ? c.SUPER_TACKLE_POINTS : c.TACKLE_POINTS;
}

export function isDoOrDie(emptyStreak, c = CONFIG) {
  return emptyStreak >= c.DO_OR_DIE_AFTER_EMPTY;
}

const unique = (ids) => [...new Set(ids)];

// raid: { outcome, tagged: [ids], holders: [ids], fouls: [ids], bonus: bool,
//         defendersAtTackle: number, isDoOrDie: bool }
// → points for each side, who goes out, how many revive.
export function scoreRaid(raid, c = CONFIG) {
  const fouls = unique(raid.fouls ?? []);
  const touched = unique([...(raid.tagged ?? []), ...(raid.holders ?? [])]).filter((id) => !fouls.includes(id));
  const r = {
    outcome: raid.outcome,
    touchPoints: 0, foulPoints: fouls.length, bonusPoints: 0,
    tacklePoints: 0, errorPoints: 0, doOrDiePoints: 0,
    raiderOut: false, defendersOut: [...fouls],
    superTackle: false, emptyRaid: false, doOrDieFailed: false,
  };

  if (raid.outcome === OUTCOME.SAFE || raid.outcome === OUTCOME.ESCAPED) {
    r.touchPoints = touched.length;
    r.defendersOut.push(...touched);
    r.bonusPoints = raid.bonus ? 1 : 0;
    const total = r.touchPoints + r.foulPoints + r.bonusPoints;
    if (total === 0) {
      if (raid.isDoOrDie) {
        r.doOrDieFailed = true;
        r.raiderOut = true;
        r.doOrDiePoints = c.RAIDER_ERROR_POINTS;
      } else {
        r.emptyRaid = true;
      }
    }
  } else if (raid.outcome === OUTCOME.TACKLED) {
    r.raiderOut = true;
    r.bonusPoints = raid.bonus ? 1 : 0;
    r.superTackle = isSuperTackle(raid.defendersAtTackle, c);
    r.tacklePoints = tacklePoints(raid.defendersAtTackle, c);
  } else if (raid.outcome === OUTCOME.RAIDER_OUT) {
    r.raiderOut = true;
    r.errorPoints = c.RAIDER_ERROR_POINTS;
  } else {
    throw new Error(`Unknown outcome ${raid.outcome}`);
  }

  r.raidTotal = r.touchPoints + r.foulPoints + r.bonusPoints;
  r.defTotal = r.tacklePoints + r.errorPoints + r.doOrDiePoints;
  r.raidRevivals = r.raidTotal - r.bonusPoints;
  r.defRevivals = r.defTotal;
  return r;
}

// First out → first back.
export function revive(outQueue, n) {
  const k = Math.max(0, Math.min(n, outQueue.length));
  return { revived: outQueue.slice(0, k), outQueue: outQueue.slice(k) };
}

// teams: { [teamId]: { score, roster: [ids], onCourt: [ids], outQueue: [ids], emptyStreak } }
// Returns { teams (new objects), score (from scoreRaid), revived: {id: [ids]}, allOut: [teamIds],
//           points: {id: n} } — nothing is mutated.
export function applyRaid(teams, raidingId, defendingId, raiderId, raid, c = CONFIG) {
  const score = scoreRaid(raid, c);
  const t = {};
  for (const [id, s] of Object.entries(teams)) {
    t[id] = { ...s, onCourt: [...s.onCourt], outQueue: [...s.outQueue] };
  }
  const R = t[raidingId];
  const D = t[defendingId];
  const points = { [raidingId]: score.raidTotal, [defendingId]: score.defTotal };

  // 1. Outs
  const sendOut = (team, id) => {
    if (!team.onCourt.includes(id)) return;
    team.onCourt = team.onCourt.filter((x) => x !== id);
    team.outQueue.push(id);
  };
  for (const id of score.defendersOut) sendOut(D, id);
  if (score.raiderOut) sendOut(R, raiderId);

  // 2. Revivals (not for bonus points)
  const revived = { [raidingId]: [], [defendingId]: [] };
  for (const [team, id, n] of [[R, raidingId, score.raidRevivals], [D, defendingId, score.defRevivals]]) {
    const res = revive(team.outQueue, n);
    team.outQueue = res.outQueue;
    team.onCourt.push(...res.revived);
    revived[id] = res.revived;
  }

  // 3. All out: opponent +2, all seven return
  const allOut = [];
  for (const [id, other] of [[raidingId, defendingId], [defendingId, raidingId]]) {
    if (t[id].onCourt.length === 0) {
      allOut.push(id);
      points[other] += c.ALL_OUT_POINTS;
      t[id].onCourt = [...t[id].roster];
      t[id].outQueue = [];
    }
  }

  R.score += points[raidingId];
  D.score += points[defendingId];

  // 4. Empty-raid streak (raiding team only)
  R.emptyStreak = raid.isDoOrDie ? 0 : score.emptyRaid ? R.emptyStreak + 1 : 0;

  return { teams: t, score, revived, allOut, points };
}
