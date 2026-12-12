import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KAL_ORDER, KAL_TINES, KAL_RANGE, KAL_DIAGRAM, kalimbaTab, kalimbaFingerings } from '../ui/kalimba.js';
import { instrumentById, familyOf, hornView } from '../ui/horn.js';

const C_MAJOR = [0, 2, 4, 5, 7, 9, 11];

test('17 tines: C major C4–E6, lowest in the middle, alternating outward', () => {
  assert.equal(KAL_ORDER.length, 17);
  assert.deepEqual([...KAL_ORDER].sort((a, b) => a - b), Array.from({ length: 29 }, (_, i) => 60 + i).filter((m) => C_MAJOR.includes(m % 12)));
  assert.equal(KAL_ORDER[8], 60);
  // Scale steps alternate sides: C4 middle, D4 left, E4 right, F4 left …
  const sorted = [...KAL_TINES].sort((a, b) => a.midi - b.midi);
  for (let i = 1; i < sorted.length; i++) {
    assert.equal(Math.abs(sorted[i].i - 8), Math.ceil(i / 2), `${sorted[i].midi}`);
    assert.equal(sorted[i].side, i % 2 ? 'L' : 'R');
  }
  // Tines get shorter towards the edges (higher notes).
  for (const t of KAL_TINES) if (t.i !== 8) assert.ok(t.len < KAL_TINES[8].len);
});

test('number tabs: degree of C, a dot per octave above the middle', () => {
  assert.equal(kalimbaTab(60), '1');
  assert.equal(kalimbaTab(67), '5');
  assert.equal(kalimbaTab(72), '1̇');
  assert.equal(kalimbaTab(88), '3̈');
});

test('fingerings: one tine per C-major note in range, none otherwise', () => {
  for (let m = KAL_RANGE.low - 2; m <= KAL_RANGE.high + 2; m++) {
    const f = kalimbaFingerings(m);
    const on = m >= KAL_RANGE.low && m <= KAL_RANGE.high && C_MAJOR.includes(m % 12);
    assert.equal(f.length, on ? 1 : 0, `${m}`);
    if (on) assert.equal(KAL_TINES.find((t) => t.id === f[0].keys[0]).midi, m);
  }
  assert.match(kalimbaFingerings(62)[0].tip, /Left thumb/);
  assert.match(kalimbaFingerings(64)[0].tip, /Right thumb/);
});

test('diagram fits its box; the view works in C and in other keys', () => {
  for (const t of KAL_TINES) {
    assert.ok(t.x >= 3 && t.x + 7.5 <= KAL_DIAGRAM.w - 3);
    assert.ok(KAL_DIAGRAM.bridge - t.len >= KAL_DIAGRAM.top);
  }
  const k = instrumentById('kalimba');
  assert.equal(k.family, 'kalimba');
  assert.deepEqual(familyOf(k).range, KAL_RANGE);
  for (const pc of [0, 7, 4]) {
    const h = hornView({ instrumentId: 'kalimba', pitch: 'written', rootPc: pc, modeId: 'ionian' });
    assert.ok(h.cells.length);
    // In C every scale note has a tine.
    if (pc === 0) for (const c of h.cells.filter((x) => x.inScale)) assert.equal(kalimbaFingerings(c.midi).length, 1, `${c.midi}`);
  }
});
