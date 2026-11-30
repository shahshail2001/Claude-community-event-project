// Unit checks for the struggle maths (CLAUDE.md §9). Run: npm test
import assert from 'node:assert/strict';
import { holdersStrength, tapsToBreakEven, startMeter } from '../src/systems/StruggleSystem.js';
import { CONFIG, courtGeometry } from '../src/config.js';

let passed = 0;
const test = (name, fn) => { fn(); passed += 1; console.log('  ✓', name); };
const HUMAN_MASH_TPS = 8; // a fast human mashes ~8 taps/s

console.log('Struggle (§9)');
test('holdersStrength = sum(strength/10) × (1 + 0.25 × (holders − 1))', () => {
  assert.equal(holdersStrength([7]), 0.7);
  assert.ok(Math.abs(holdersStrength([7, 7]) - 1.4 * 1.25) < 1e-9);
  assert.ok(Math.abs(holdersStrength([7, 7, 7]) - 2.1 * 1.5) < 1e-9);
});
test('start meter: closer to the midline = higher', () => {
  const half = courtGeometry().width / 2;
  assert.equal(startMeter(0), CONFIG.STRUGGLE_START_NEAR);
  assert.equal(startMeter(half), CONFIG.STRUGGLE_START_FAR);
  assert.ok(startMeter(60) > startMeter(300));
});
const raider = 6;
const one = tapsToBreakEven([7], raider);
const two = tapsToBreakEven([7, 7], raider);
const three = tapsToBreakEven([7, 7, 7], raider);
test(`escaping 1 holder is possible (${one.toFixed(1)} taps/s to break even)`, () => {
  assert.ok(one < HUMAN_MASH_TPS / 2);
});
test(`2 holders is hard but possible (${two.toFixed(1)} taps/s)`, () => {
  assert.ok(two > one * 2 && two < HUMAN_MASH_TPS);
});
test(`3 holders is very hard (${three.toFixed(1)} taps/s, more than a fast human mash)`, () => {
  assert.ok(three > HUMAN_MASH_TPS);
});
const humanThree = three / CONFIG.HUMAN_PULL_MULT;
test(`…still more than a fast human mash with HUMAN_PULL_MULT ${CONFIG.HUMAN_PULL_MULT} (${humanThree.toFixed(1)} taps/s)`, () => {
  assert.ok(humanThree > HUMAN_MASH_TPS);
});
console.log(`\n${passed} struggle checks passed`);
