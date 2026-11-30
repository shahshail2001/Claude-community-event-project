// Unit checks for Stats.js (Step 10). Run: npm test
import assert from 'node:assert/strict';
import Stats, { attackSide } from '../src/systems/Stats.js';
import { applyRaid, OUTCOME } from '../src/systems/Rules.js';

let passed = 0;
const test = (name, fn) => { fn(); passed += 1; console.log('  ✓', name); };
const ids = (p) => [1, 2, 3, 4, 5, 6, 7].map((n) => `${p}${n}`);
const teamsMeta = [
  { id: 'A', name: 'Alpha', players: ids('a').map((id) => ({ id, name: id, jerseyNumber: 1 })) },
  { id: 'B', name: 'Beta', players: ids('b').map((id) => ({ id, name: id, jerseyNumber: 1 })) },
];
const fresh = () => ({
  A: { score: 0, emptyStreak: 0, roster: ids('a'), onCourt: ids('a'), outQueue: [] },
  B: { score: 0, emptyStreak: 0, roster: ids('b'), onCourt: ids('b'), outQueue: [] },
});
const raid = (raw) => ({
  raidingTeamId: 'A', defendingTeamId: 'B', raiderId: 'a1', raiderSide: 'left', attackY: 360,
  tagged: [], fouls: [], holders: [], bonus: false, isDoOrDie: false, defendersAtTackle: 7, ...raw,
});
const record = (st, r) => { st.recordRaid(r, applyRaid(fresh(), 'A', 'B', 'a1', r), 1); };

console.log('Stats');
test('attack side is from the raider’s own view', () => {
  assert.equal(attackSide(360, 'left'), 'centre');
  assert.equal(attackSide(100, 'left'), 'left');   // up the screen = left hand of a raider facing +x
  assert.equal(attackSide(100, 'right'), 'right'); // mirrored for the other half
});
test('successful raid with 2 tags + bonus', () => {
  const st = new Stats(teamsMeta);
  record(st, raid({ outcome: OUTCOME.SAFE, tagged: ['b1', 'b2'], bonus: true, attackY: 100 }));
  const a = st.teams.A;
  assert.equal(a.raids, 1); assert.equal(a.successful, 1); assert.equal(a.raidPoints, 3); assert.equal(a.bonusPoints, 1);
  assert.equal(a.sides.left.successful, 1); assert.equal(st.players.a1.raidPoints, 3);
  assert.equal(st.players.b1.timesOut, 1);
});
test('super tackle credited to the first holder; struggle won by defence', () => {
  const st = new Stats(teamsMeta);
  record(st, raid({ outcome: OUTCOME.TACKLED, holders: ['b3', 'b4'], defendersAtTackle: 2 }));
  assert.equal(st.teams.B.superTackles, 1); assert.equal(st.teams.B.tacklePoints, 2);
  assert.equal(st.players.b3.tacklePoints, 2); assert.equal(st.players.b4.strugglesWon, 1);
  assert.equal(st.teams.A.failed, 1); assert.equal(st.players.a1.strugglesLost, 1);
  assert.ok(st.moments.some((m) => m.text.includes('SUPER TACKLE')));
});
test('empty raid and escape', () => {
  const st = new Stats(teamsMeta);
  record(st, raid({ outcome: OUTCOME.SAFE }));
  record(st, raid({ outcome: OUTCOME.ESCAPED, holders: ['b5'] }));
  assert.equal(st.teams.A.empty, 1); assert.equal(st.teams.A.strugglesWon, 1); assert.equal(st.teams.B.strugglesLost, 1);
  assert.equal(st.halves[1].A.raids, 2);
});
console.log(`\n${passed} stats checks passed`);
