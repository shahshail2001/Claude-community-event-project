// Unit checks for MatchManager + TeamAI (CLAUDE.md §6, §10). Run: npm test
import assert from 'node:assert/strict';
import MatchManager from '../src/systems/MatchManager.js';
import { pickRaider, pickFormation, nextInRotation } from '../src/systems/TeamAI.js';

let passed = 0;
const test = (name, fn) => { fn(); passed += 1; console.log('  ✓', name); };
console.log('Match flow (§6)');
test('teams alternate raids', () => {
  const m = new MatchManager(['A', 'B'], 'A');
  assert.equal(m.nextRaiderId, 'A'); m.raidDone({}, { A: 0, B: 0 });
  assert.equal(m.nextRaiderId, 'B'); m.raidDone({}, { A: 0, B: 0 }); assert.equal(m.nextRaiderId, 'A');
});
test('clock only moves on tick; half ends after the raid in which it hits 0', () => {
  const m = new MatchManager(['A', 'B'], 'A');
  m.tick(10); assert.equal(m.clockS, 4 * 60 - 10);
  m.tick(9999); assert.equal(m.clockS, 0);
  assert.equal(m.raidDone({}, { A: 3, B: 2 }), 'halfTime');
});
test('2nd half: the team that raided second raids first', () => {
  const m = new MatchManager(['A', 'B'], 'A'); m.tick(999); m.raidDone({}, {});
  m.startSecondHalf(); assert.equal(m.half, 2); assert.equal(m.nextRaiderId, 'B'); assert.equal(m.clockS, 240);
});
test('full time with a winner', () => {
  const m = new MatchManager(['A', 'B'], 'A'); m.startSecondHalf(); m.tick(999);
  assert.equal(m.raidDone({}, { A: 20, B: 18 }), 'fullTime');
});
test('tie → golden raid; one raid each; more points wins', () => {
  const m = new MatchManager(['A', 'B'], 'B'); m.startSecondHalf(); m.tick(999);
  assert.equal(m.raidDone({}, { A: 10, B: 10 }), 'golden');
  assert.equal(m.nextRaiderId, 'B');
  assert.equal(m.raidDone({ B: 1, A: 0 }, {}), 'continue');
  assert.equal(m.raidDone({ A: 0, B: 1 }, {}), 'fullTime'); // B 2 – A 0 in the golden round
});
test('golden round tied → repeat', () => {
  const m = new MatchManager(['A', 'B'], 'A'); m.startGolden();
  m.raidDone({ A: 1 }, {}); assert.equal(m.raidDone({ B: 1 }, {}), 'continue');
  assert.equal(m.golden.round, 2); m.raidDone({ A: 2 }, {}); assert.equal(m.raidDone({ B: 0 }, {}), 'fullTime');
});
console.log('TeamAI (§10)');
const P = (id, raidSkill, stamina = 100, speed = 7, isOut = false) => ({ id, stats: { raidSkill, speed }, stamina, isOut });
test('raider: best raidSkill weighted by stamina; out players never picked', () => {
  assert.equal(pickRaider([P('a', 9, 40), P('b', 8, 100), P('c', 10, 100, 7, true)], false).id, 'b');
});
test('do-or-die → best raider regardless of stamina', () => {
  assert.equal(pickRaider([P('a', 9, 20), P('b', 8, 100)], true).id, 'a');
});
test('formation: fast raider or few defenders → deep_corners, else standard', () => {
  assert.equal(pickFormation(7, P('r', 9, 100, 9)), 'deep_corners');
  assert.equal(pickFormation(4, P('r', 9, 100, 7)), 'deep_corners');
  assert.equal(pickFormation(6, P('r', 9, 100, 7)), 'standard');
});
test('human rotation: next on court after the last raider, skipping out players', () => {
  const ps = [P('r1', 9), P('r2', 8), P('x', 5, 100, 7, true), P('y', 4)];
  assert.equal(nextInRotation(ps, null).id, 'r1');
  assert.equal(nextInRotation(ps, 'r1').id, 'r2');
  assert.equal(nextInRotation(ps, 'r2').id, 'y');
  assert.equal(nextInRotation(ps, 'y').id, 'r1');
});
console.log(`\n${passed} match/TeamAI checks passed`);
