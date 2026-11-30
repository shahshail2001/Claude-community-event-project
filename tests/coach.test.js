// Unit checks for the offline tips + report (Step 14). Run: npm test
import assert from 'node:assert/strict';
import Stats from '../src/systems/Stats.js';
import { applyRaid, OUTCOME } from '../src/systems/Rules.js';
import { halfTimeTips, matchReport } from '../src/systems/Coach.js';

let passed = 0;
const test = (name, fn) => { fn(); passed += 1; console.log('  ✓', name); };
const ids = (p) => [1, 2, 3, 4, 5, 6, 7].map((n) => `${p}${n}`);
const meta = [
  { id: 'H', name: 'Home', players: ids('h').map((id) => ({ id, name: `P${id}`, jerseyNumber: 1 })) },
  { id: 'A', name: 'Away', players: ids('a').map((id) => ({ id, name: `P${id}`, jerseyNumber: 1 })) },
];
const fresh = () => ({
  H: { score: 0, emptyStreak: 0, roster: ids('h'), onCourt: ids('h'), outQueue: [] },
  A: { score: 0, emptyStreak: 0, roster: ids('a'), onCourt: ids('a'), outQueue: [] },
});
const rec = (st, R, D, raider, raw) => {
  const r = { raidingTeamId: R, defendingTeamId: D, raiderId: raider, raiderSide: 'left', attackY: 360,
    tagged: [], fouls: [], holders: [], bonus: false, isDoOrDie: false, defendersAtTackle: 7, ...raw };
  st.recordRaid(r, applyRaid(fresh(), R, D, raider, r), 1);
};

console.log('Coach (offline)');
test('always exactly 3 tips, even with no data', () => {
  const st = new Stats(meta);
  assert.equal(halfTimeTips(st.summary(), 'H', 'A').length, 3);
});
test('specific tip: raids failing on one side', () => {
  const st = new Stats(meta);
  for (let i = 0; i < 3; i++) rec(st, 'H', 'A', 'h1', { outcome: OUTCOME.TACKLED, attackY: 100 }); // raider's left
  const tips = halfTimeTips(st.summary(), 'H', 'A');
  assert.ok(tips[0].includes('fail on the left side'), tips[0]);
});
test('report has a headline and roughly 120 words', () => {
  const st = new Stats(meta);
  rec(st, 'H', 'A', 'h1', { outcome: OUTCOME.SAFE, tagged: ['a1', 'a2', 'a3'] });
  rec(st, 'A', 'H', 'a1', { outcome: OUTCOME.TACKLED, holders: ['h2'], defendersAtTackle: 3 });
  const teams = [{ id: 'H', name: 'Home', score: 25 }, { id: 'A', name: 'Away', score: 18 }];
  const rep = matchReport(st.summary(), teams, 'H');
  assert.match(rep.headline, /Home beat Away 25–18/);
  const words = rep.body.split(/\s+/).length;
  assert.ok(words > 60 && words < 170, `words ${words}`);
});
console.log(`\n${passed} coach checks passed`);
