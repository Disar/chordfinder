import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BLOW, DRAW, HARP_RANGE, HARP_NOTES, harpFingerings, harpPosition } from '../ui/harmonica.js';
import { instrumentsOf, familyOf, soundsLine } from '../ui/horn.js';

const tabs = (m) => harpFingerings(m).map((f) => f.tab);

test('Richter layout on a C harp (Wikipedia table)', () => {
  assert.deepEqual(BLOW, [60, 64, 67, 72, 76, 79, 84, 88, 91, 96]);   // C E G C E G C E G C
  assert.deepEqual(DRAW, [62, 67, 71, 74, 77, 81, 83, 86, 89, 93]);   // D G B D F A B D F A
});

test('bends: the higher reed bends down to a half step above the lower one', () => {
  assert.deepEqual(tabs(61), ["-1'"]);
  assert.deepEqual([65, 66].map((m) => tabs(m)[0]), ["-2''", "-2'"]);
  assert.deepEqual([68, 69, 70].map((m) => tabs(m)[0]), ["-3'''", "-3''", "-3'"]);
  assert.equal(tabs(73)[0], "-4'");
  assert.equal(tabs(80)[0], "-6'");
  assert.equal(tabs(87)[0], "8'");
  assert.equal(tabs(90)[0], "9'");
  assert.deepEqual([94, 95].map((m) => tabs(m)[0]), ["10''", "10'"]);
  // No bends where the reeds are a half step apart (5, 7).
  assert.ok(!HARP_NOTES.some((n) => (n.hole === 5 || n.hole === 7) && n.bend));
  for (const n of HARP_NOTES.filter((x) => x.bend)) {
    const hi = Math.max(BLOW[n.hole - 1], DRAW[n.hole - 1]), lo = Math.min(BLOW[n.hole - 1], DRAW[n.hole - 1]);
    assert.ok(n.midi < hi && n.midi > lo, n.tab);
    assert.equal(n.dir, DRAW[n.hole - 1] > BLOW[n.hole - 1] ? 'draw' : 'blow', n.tab);
  }
});

test('fully chromatic C4–C7 with overblows; naturals first', () => {
  for (let m = HARP_RANGE.low; m <= HARP_RANGE.high; m++) assert.ok(harpFingerings(m).length, `${m}`);
  assert.deepEqual(tabs(63), ['1o']);    // E♭4: only by overblowing
  assert.deepEqual(tabs(67), ['-2', '3']); // G4: draw 2 (cross harp) or blow 3
  assert.equal(tabs(85)[0], '-7o');      // C♯6 overdraw
  for (let m = HARP_RANGE.low; m <= HARP_RANGE.high; m++) {
    const [first] = harpFingerings(m);
    const natural = BLOW.includes(m) || DRAW.includes(m);
    assert.equal(!/['o]/.test(first.tab), natural, `${m}: ${first.tab}`);
  }
});

test('positions follow the circle of fifths: 2nd = cross harp', () => {
  assert.equal(harpPosition(0).n, 1);
  assert.equal(harpPosition(7).label, '2nd position (cross harp)');
  assert.equal(harpPosition(2).n, 3);
  assert.equal(harpPosition(9).n, 4);
  assert.equal(harpPosition(5).n, 12);
});

test('harps in other keys transpose like a horn; tab stays the C-harp tab', () => {
  const harps = instrumentsOf('harmonica');
  assert.deepEqual(harps.map((h) => h.key), ['C', 'G', 'A', 'B♭', 'D', 'F']);
  const g = harps.find((h) => h.key === 'G');
  assert.equal(soundsLine(g), 'sounds a perfect 4th lower than written');
  for (const h of harps) {
    assert.deepEqual(familyOf(h).range, HARP_RANGE);
    // The harp's lowest note, sounding: its key.
    assert.equal(((60 - h.shift) % 12 + 12) % 12, { C: 0, G: 7, A: 9, 'B♭': 10, D: 2, F: 5 }[h.key]);
  }
});
