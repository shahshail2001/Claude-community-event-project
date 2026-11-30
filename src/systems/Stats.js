import { CONFIG } from '../config.js';
import { OUTCOME } from './Rules.js';

// Per-match stats for both teams and every player (§12 half/full time, Step 10).
// Pure data: fed with the result of each raid (RaidManager result + Rules.applyRaid output).
const teamBlank = () => ({
  raids: 0, successful: 0, failed: 0, empty: 0,
  raidPoints: 0, touchPoints: 0, bonusPoints: 0, tacklePoints: 0, otherPoints: 0, allOutPoints: 0,
  superTackles: 0, allOuts: 0, strugglesWon: 0, strugglesLost: 0,
  sides: { left: { raids: 0, successful: 0, failed: 0 }, centre: { raids: 0, successful: 0, failed: 0 }, right: { raids: 0, successful: 0, failed: 0 } },
});
const playerBlank = () => ({
  raids: 0, successful: 0, failed: 0, empty: 0, raidPoints: 0, bonusPoints: 0,
  tacklePoints: 0, superTackles: 0, strugglesWon: 0, strugglesLost: 0, timesOut: 0,
});

// Which side of the court the raid attacked, from the raider's own point of view
// (facing the opponents): lateral offset → 'left' | 'centre' | 'right'.
export function attackSide(y, raiderOwnSide, c = CONFIG, centreY = c.GAME_H / 2) {
  const latM = (y - centreY) / c.PX_PER_M;
  // A raider from the left half faces +x, so his left hand points up the screen (−y).
  const towardRaidersRight = raiderOwnSide === 'left' ? latM : -latM;
  if (Math.abs(towardRaidersRight) < c.STATS_CENTRE_M) return 'centre';
  return towardRaidersRight > 0 ? 'right' : 'left';
}

export default class Stats {
  // teams: [{ id, name, players: [{ id, name, jerseyNumber }] }]
  constructor(teams) {
    this.teams = {};
    this.players = {};
    this.names = {};
    this.halves = { 1: {}, 2: {} };
    for (const t of teams) {
      this.teams[t.id] = teamBlank();
      this.halves[1][t.id] = teamBlank();
      this.halves[2][t.id] = teamBlank();
      this.names[t.id] = t.name;
      for (const p of t.players) this.players[p.id] = { ...playerBlank(), name: p.name, jersey: p.jerseyNumber, teamId: t.id };
    }
    this.moments = [];
  }

  // result: RaidManager result (+ attackY, raiderSide), res: Rules.applyRaid output, half: 1|2, golden: bool
  recordRaid(result, res, half, golden = false) {
    const s = res.score;
    const R = result.raidingTeamId;
    const D = result.defendingTeamId;
    const halfStats = this.halves[Math.min(half, 2)];
    const side = attackSide(result.attackY, result.raiderSide);
    const successful = !s.raiderOut && s.raidTotal > 0;
    const failed = s.raiderOut;
    const raider = this.players[result.raiderId];
    const tackler = result.holders.length ? this.players[result.holders[0]] : null;
    const struggled = result.holders.length > 0;

    for (const T of [this.teams, halfStats]) {
      const rt = T[R];
      const dt = T[D];
      rt.raids += 1;
      rt.successful += successful ? 1 : 0;
      rt.failed += failed ? 1 : 0;
      rt.empty += s.emptyRaid ? 1 : 0;
      rt.touchPoints += s.touchPoints;
      rt.bonusPoints += s.bonusPoints;
      rt.raidPoints += s.touchPoints + s.bonusPoints;
      rt.otherPoints += s.foulPoints;
      dt.tacklePoints += s.tacklePoints;
      dt.otherPoints += s.errorPoints + s.doOrDiePoints;
      dt.superTackles += s.superTackle ? 1 : 0;
      rt.sides[side].raids += 1;
      rt.sides[side].successful += successful ? 1 : 0;
      rt.sides[side].failed += failed ? 1 : 0;
      if (struggled) {
        const escaped = result.outcome === OUTCOME.ESCAPED;
        rt.strugglesWon += escaped ? 1 : 0;
        rt.strugglesLost += escaped ? 0 : 1;
        dt.strugglesWon += escaped ? 0 : 1;
        dt.strugglesLost += escaped ? 1 : 0;
      }
      for (const id of res.allOut) {
        const other = id === R ? D : R;
        T[other].allOuts += 1;
        T[other].allOutPoints += CONFIG.ALL_OUT_POINTS;
      }
    }

    raider.raids += 1;
    raider.successful += successful ? 1 : 0;
    raider.failed += failed ? 1 : 0;
    raider.empty += s.emptyRaid ? 1 : 0;
    raider.raidPoints += s.touchPoints + s.bonusPoints;
    raider.bonusPoints += s.bonusPoints;
    raider.timesOut += s.raiderOut ? 1 : 0;
    for (const id of s.defendersOut) this.players[id].timesOut += 1;
    if (tackler && result.outcome === OUTCOME.TACKLED) {
      tackler.tacklePoints += s.tacklePoints;
      tackler.superTackles += s.superTackle ? 1 : 0;
    }
    if (struggled) {
      const escaped = result.outcome === OUTCOME.ESCAPED;
      raider.strugglesWon += escaped ? 1 : 0;
      raider.strugglesLost += escaped ? 0 : 1;
      for (const id of result.holders) {
        this.players[id].strugglesWon += escaped ? 0 : 1;
        this.players[id].strugglesLost += escaped ? 1 : 0;
      }
    }
    this.addMoments(result, res, half, golden, raider);
  }

  // Key moments for the match report (Step 14).
  addMoments(result, res, half, golden, raider) {
    const s = res.score;
    const who = raider.name;
    const team = this.names[result.raidingTeamId];
    const def = this.names[result.defendingTeamId];
    const push = (text) => this.moments.push({ half, golden, text });
    if (golden) push(`Golden Raid: ${who} (${team}) — ${res.points[result.raidingTeamId]} for ${team}, ${res.points[result.defendingTeamId]} for ${def}`);
    if (s.superTackle) push(`${def} pulled off a SUPER TACKLE on ${who}`);
    if (result.outcome === OUTCOME.ESCAPED) push(`${who} dragged ${result.holders.length} ${def} defender(s) to the midline`);
    if (s.raidTotal >= CONFIG.BIG_RAID_POINTS) push(`${who} scored a ${s.raidTotal}-point raid`);
    if (s.doOrDieFailed) push(`${who} failed a Do-or-Die raid`);
    else if (result.isDoOrDie && s.raidTotal > 0) push(`${who} won a Do-or-Die raid`);
    for (const id of res.allOut) push(`ALL OUT: ${this.names[id]} were wiped out`);
  }

  // Best scorers (raid + tackle points) for a team.
  topPlayers(teamId, n = 3) {
    return Object.values(this.players)
      .filter((p) => p.teamId === teamId)
      .map((p) => ({ ...p, points: p.raidPoints + p.tacklePoints }))
      .sort((a, b) => b.points - a.points || b.raidPoints - a.raidPoints)
      .slice(0, n);
  }

  // Plain object for scenes.
  summary() {
    return {
      teams: JSON.parse(JSON.stringify(this.teams)),
      halves: JSON.parse(JSON.stringify(this.halves)),
      players: JSON.parse(JSON.stringify(this.players)),
      names: { ...this.names },
      moments: [...this.moments],
      top: Object.fromEntries(Object.keys(this.teams).map((id) => [id, this.topPlayers(id)])),
    };
  }
}
