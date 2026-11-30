import { CONFIG } from '../config.js';

// Match clock, halves, raid order, side switch and Golden Raid (§6). No Phaser.
// The clock only runs while a raid is live (the scene calls tick() then).
export default class MatchManager {
  // teamIds: [a, b]; firstRaiderId: who raids first in the 1st half
  constructor(teamIds, firstRaiderId, c = CONFIG) {
    this.c = c;
    this.teamIds = teamIds;
    this.firstRaiderId = firstRaiderId;
    this.half = 1;
    this.clockS = c.HALF_MINUTES * 60;
    this.phase = 'regular';      // 'regular' | 'golden' | 'over'
    this.nextRaiderId = firstRaiderId;
    this.raidNo = 0;
    this.golden = null;
  }

  other(id) {
    return this.teamIds[0] === id ? this.teamIds[1] : this.teamIds[0];
  }

  tick(dtS) {
    if (this.phase === 'regular') this.clockS = Math.max(0, this.clockS - dtS);
  }

  // After each raid. points: {teamId: points scored in that raid}, scores: {teamId: total}.
  // Returns 'continue' | 'halfTime' | 'golden' | 'fullTime'.
  raidDone(points, scores) {
    this.raidNo += 1;
    this.nextRaiderId = this.other(this.nextRaiderId);

    if (this.phase === 'golden') {
      for (const id of this.teamIds) this.golden.points[id] += points[id] ?? 0;
      this.golden.raids += 1;
      if (this.golden.raids < 2) return 'continue';
      const [a, b] = this.teamIds;
      if (this.golden.points[a] !== this.golden.points[b]) { this.phase = 'over'; return 'fullTime'; }
      this.golden.round += 1;  // still tied → another golden round
      this.golden.raids = 0;
      this.golden.points = { [a]: 0, [b]: 0 };
      return 'continue';
    }

    if (this.clockS > 0) return 'continue';
    if (this.half === 1) return 'halfTime';
    const [a, b] = this.teamIds;
    if (scores[a] === scores[b]) { this.startGolden(); return 'golden'; }
    this.phase = 'over';
    return 'fullTime';
  }

  // §6: the team that raided second now raids first.
  startSecondHalf() {
    this.half = 2;
    this.clockS = this.c.HALF_MINUTES * 60;
    this.nextRaiderId = this.other(this.firstRaiderId);
  }

  // §6: each team gets one raid; more points wins; repeat while tied.
  startGolden() {
    const [a, b] = this.teamIds;
    this.phase = 'golden';
    this.golden = { round: 1, raids: 0, points: { [a]: 0, [b]: 0 } };
    this.nextRaiderId = this.firstRaiderId;
  }
}
