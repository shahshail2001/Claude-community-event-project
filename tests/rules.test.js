// Unit checks for src/systems/Rules.js — one block per rule in CLAUDE.md §7.
// Run: npm test
import assert from 'node:assert/strict';
import { scoreRaid, applyRaid, revive, isDoOrDie, isBonusAvailable, tacklePoints, OUTCOME } from '../src/systems/Rules.js';

let passed = 0;
const test = (name, fn) => { fn(); passed += 1; console.log('  ✓', name); };

const roster = (p) => [1, 2, 3, 4, 5, 6, 7].map((n) => `${p}${n}`);
const team = (p, { out = [], score = 0, emptyStreak = 0 } = {}) => ({
  score, emptyStreak, roster: roster(p), outQueue: [...out], onCourt: roster(p).filter((id) => !out.includes(id)),
});
const match = (aOpts, bOpts) => ({ A: team('a', aOpts), B: team('b', bOpts) });
// A raids with a1 unless said otherwise.
const play = (teams, raid, raider = 'a1') => applyRaid(teams, 'A', 'B', raider, { isDoOrDie: false, ...raid });

console.log('Raider is OUT');
test('raider error (chant/breath/clock/boundary): raiders 0, defence +1, raider out', () => {
  const r = play(match(), { outcome: OUTCOME.RAIDER_OUT });
  assert.equal(r.teams.A.score, 0); assert.equal(r.teams.B.score, 1);
  assert.deepEqual(r.teams.A.outQueue, ['a1']);
});
test('raider error ignores tags', () => {
  const r = play(match(), { outcome: OUTCOME.RAIDER_OUT, tagged: ['b1', 'b2'] });
  assert.equal(r.teams.A.score, 0); assert.equal(r.teams.B.onCourt.length, 7);
});
test('tackle: defence +1, raider out, tags do not count', () => {
  const r = play(match(), { outcome: OUTCOME.TACKLED, tagged: ['b3'], defendersAtTackle: 7 });
  assert.equal(r.teams.B.score, 1); assert.equal(r.teams.A.score, 0);
  assert.ok(r.teams.B.onCourt.includes('b3')); assert.deepEqual(r.teams.A.outQueue, ['a1']);
});

console.log('Defenders are OUT');
test('tags + safe return: each tagged defender out, +1 each, in tag order', () => {
  const r = play(match(), { outcome: OUTCOME.SAFE, tagged: ['b5', 'b2'] });
  assert.equal(r.teams.A.score, 2); assert.deepEqual(r.teams.B.outQueue, ['b5', 'b2']);
});
test('struggle escape: all holders out + earlier tags, +1 each', () => {
  const r = play(match(), { outcome: OUTCOME.ESCAPED, tagged: ['b1'], holders: ['b4', 'b6', 'b1'] });
  assert.equal(r.teams.A.score, 3); assert.deepEqual(r.teams.B.outQueue, ['b1', 'b4', 'b6']);
});
test('defender stepping out / crossing midline: out, +1 raiders, even if the raider is tackled', () => {
  const r = play(match(), { outcome: OUTCOME.TACKLED, fouls: ['b7'], defendersAtTackle: 6 });
  assert.equal(r.teams.A.score, 1); assert.equal(r.teams.B.score, 1);
  // b7 went out, then the defence's tackle point brings b7 straight back (first out → first back)
  assert.deepEqual(r.revived.B, ['b7']); assert.deepEqual(r.teams.B.outQueue, []);
});
test('defender foul on a safe return: out and stays out', () => {
  const r = play(match(), { outcome: OUTCOME.SAFE, fouls: ['b7'] });
  assert.equal(r.teams.A.score, 1); assert.deepEqual(r.teams.B.outQueue, ['b7']);
});
test('foul goes out before tags in the out order, no double count', () => {
  const r = play(match(), { outcome: OUTCOME.SAFE, tagged: ['b2', 'b7'], fouls: ['b7'] });
  assert.equal(r.teams.A.score, 2); assert.deepEqual(r.teams.B.outQueue, ['b7', 'b2']);
});

console.log('Bonus point');
test('bonus available only with 6 or 7 defenders', () => {
  assert.equal(isBonusAvailable(7), true); assert.equal(isBonusAvailable(6), true); assert.equal(isBonusAvailable(5), false);
});
test('bonus on safe return: +1, nobody out', () => {
  const r = play(match(), { outcome: OUTCOME.SAFE, bonus: true });
  assert.equal(r.teams.A.score, 1); assert.equal(r.teams.B.onCourt.length, 7); assert.equal(r.score.emptyRaid, false);
});
test('bonus still counts when tackled', () => {
  const r = play(match(), { outcome: OUTCOME.TACKLED, bonus: true, defendersAtTackle: 7 });
  assert.equal(r.teams.A.score, 1); assert.equal(r.teams.B.score, 1);
});
test('bonus does NOT count when the raider gets themself out', () => {
  const r = play(match(), { outcome: OUTCOME.RAIDER_OUT, bonus: true });
  assert.equal(r.teams.A.score, 0);
});
test('bonus does not revive', () => {
  const r = play(match({ out: ['a2'] }), { outcome: OUTCOME.SAFE, bonus: true });
  assert.deepEqual(r.teams.A.outQueue, ['a2']);
});
test('bonus + tag: +2 but only one revival', () => {
  const r = play(match({ out: ['a2', 'a3'] }), { outcome: OUTCOME.SAFE, bonus: true, tagged: ['b1'] });
  assert.equal(r.teams.A.score, 2); assert.deepEqual(r.teams.A.outQueue, ['a3']);
});

console.log('Tackle points');
test('normal tackle +1, super tackle (≤3 defenders) +2', () => {
  assert.equal(tacklePoints(7), 1); assert.equal(tacklePoints(4), 1);
  assert.equal(tacklePoints(3), 2); assert.equal(tacklePoints(1), 2);
});
test('super tackle scores 2 and revives 2', () => {
  const r = play(match({}, { out: ['b1', 'b2', 'b3', 'b4'] }), { outcome: OUTCOME.TACKLED, defendersAtTackle: 3 });
  assert.equal(r.score.superTackle, true); assert.equal(r.teams.B.score, 2);
  assert.deepEqual(r.revived.B, ['b1', 'b2']); assert.deepEqual(r.teams.B.outQueue, ['b3', 'b4']);
});

console.log('All out');
test('tagging the last defenders: +2 all-out bonus, all 7 return', () => {
  const r = play(match({}, { out: ['b1', 'b2', 'b3', 'b4', 'b5'] }), { outcome: OUTCOME.SAFE, tagged: ['b6', 'b7'] });
  assert.deepEqual(r.allOut, ['B']); assert.equal(r.teams.A.score, 2 + 2);
  assert.equal(r.teams.B.onCourt.length, 7); assert.deepEqual(r.teams.B.outQueue, []);
});
test('last raider tackled: raiding team all out, defence gets tackle +1 and all-out +2', () => {
  const r = play(match({ out: ['a2', 'a3', 'a4', 'a5', 'a6', 'a7'] }), { outcome: OUTCOME.TACKLED, defendersAtTackle: 7 });
  assert.deepEqual(r.allOut, ['A']); assert.equal(r.teams.B.score, 1 + 2); assert.equal(r.teams.A.onCourt.length, 7);
});
test('revivals happen before the all-out check', () => {
  // last raider tags 1 → revives a teammate, so the raiding team is not all out after a foul-free safe return
  const r = play(match({ out: ['a2', 'a3', 'a4', 'a5', 'a6', 'a7'] }), { outcome: OUTCOME.SAFE, tagged: ['b1'] });
  assert.deepEqual(r.allOut, []); assert.deepEqual(r.teams.A.onCourt.sort(), ['a1', 'a2']);
});
test('all-out points do not revive anyone extra (all return anyway)', () => {
  const r = play(match({ out: ['a5'] }, { out: ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'] }), { outcome: OUTCOME.SAFE, tagged: ['b7'] });
  assert.equal(r.teams.A.score, 3); assert.deepEqual(r.teams.A.outQueue, []); // 1 revival from the tag
});

console.log('Revival');
test('first out → first back', () => {
  assert.deepEqual(revive(['x', 'y', 'z'], 2), { revived: ['x', 'y'], outQueue: ['z'] });
  assert.deepEqual(revive(['x'], 3), { revived: ['x'], outQueue: [] });
});
test('tag points revive the raiding team, in out order', () => {
  const r = play(match({ out: ['a6', 'a3'] }), { outcome: OUTCOME.SAFE, tagged: ['b1'] });
  assert.deepEqual(r.revived.A, ['a6']); assert.deepEqual(r.teams.A.outQueue, ['a3']);
});
test('tackle point revives the defending team', () => {
  const r = play(match({}, { out: ['b2', 'b5'] }), { outcome: OUTCOME.TACKLED, defendersAtTackle: 5 });
  assert.deepEqual(r.revived.B, ['b2']);
});
test('raider error point revives the defending team', () => {
  const r = play(match({}, { out: ['b4'] }), { outcome: OUTCOME.RAIDER_OUT });
  assert.deepEqual(r.revived.B, ['b4']);
});
test('a tackled raider can be revived by his own team’s foul point (goes out, then first back)', () => {
  const r = play(match(), { outcome: OUTCOME.TACKLED, fouls: ['b1'], defendersAtTackle: 6 });
  assert.deepEqual(r.revived.A, ['a1']); assert.deepEqual(r.teams.A.outQueue, []);
});

console.log('Empty raids & Do-or-Die');
test('safe return with 0 points = empty raid, streak +1', () => {
  const r = play(match(), { outcome: OUTCOME.SAFE });
  assert.equal(r.score.emptyRaid, true); assert.equal(r.teams.A.emptyStreak, 1); assert.equal(r.teams.A.score, 0);
});
test('2 consecutive empty raids → next raid is Do-or-Die', () => {
  let t = match();
  t = play(t, { outcome: OUTCOME.SAFE }).teams;
  assert.equal(isDoOrDie(t.A.emptyStreak), false);
  t = play(t, { outcome: OUTCOME.SAFE }).teams;
  assert.equal(isDoOrDie(t.A.emptyStreak), true);
});
test('a scoring raid resets the empty streak', () => {
  const r = play(match({ emptyStreak: 1 }), { outcome: OUTCOME.SAFE, tagged: ['b1'] });
  assert.equal(r.teams.A.emptyStreak, 0);
});
test('a raid where the raider is out also resets the streak', () => {
  const r = play(match({ emptyStreak: 1 }), { outcome: OUTCOME.RAIDER_OUT });
  assert.equal(r.teams.A.emptyStreak, 0);
});
test('Do-or-Die with 0 points: raider out, defence +1 (revives 1), streak reset', () => {
  const r = play(match({ emptyStreak: 2 }, { out: ['b3'] }), { outcome: OUTCOME.SAFE, isDoOrDie: true });
  assert.equal(r.score.doOrDieFailed, true); assert.equal(r.teams.B.score, 1);
  assert.deepEqual(r.teams.A.outQueue, ['a1']); assert.deepEqual(r.revived.B, ['b3']);
  assert.equal(r.teams.A.emptyStreak, 0); assert.equal(r.score.emptyRaid, false);
});
test('Do-or-Die satisfied by a bonus point alone', () => {
  const r = play(match({ emptyStreak: 2 }), { outcome: OUTCOME.SAFE, isDoOrDie: true, bonus: true });
  assert.equal(r.score.doOrDieFailed, false); assert.equal(r.teams.A.score, 1); assert.equal(r.teams.A.emptyStreak, 0);
});
test('Do-or-Die with a tag succeeds normally', () => {
  const r = play(match({ emptyStreak: 2 }), { outcome: OUTCOME.SAFE, isDoOrDie: true, tagged: ['b2'] });
  assert.equal(r.teams.A.score, 1); assert.equal(r.score.raiderOut, false);
});

console.log('Purity');
test('applyRaid does not mutate its input', () => {
  const t = match({ out: ['a2'] });
  const before = JSON.stringify(t);
  play(t, { outcome: OUTCOME.SAFE, tagged: ['b1', 'b2'] });
  assert.equal(JSON.stringify(t), before);
});

console.log(`\n${passed} rule checks passed`);
