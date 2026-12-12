import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RANGE, PARTIALS, tromboneFingerings, samePosition } from '../ui/trombone.js';
import { hornView, instrumentsOf } from '../ui/horn.js';

const pos = (m) => tromboneFingerings(m).map((f) => +f.keys[0].slice(1));

test('every note E2–C5 has a position, each a partial lowered by (position − 1) semitones', () => {
  for (let m = RANGE.low; m <= RANGE.high; m++) {
    const f = tromboneFingerings(m);
    assert.ok(f.length, `${m}`);
    for (const a of f) {
      const n = +a.keys[0].slice(1);
      assert.ok(n >= 1 && n <= 7);
      assert.equal(a.partial - (n - 1), m);
      assert.ok(PARTIALS.includes(a.partial));
    }
  }
  assert.equal(tromboneFingerings(39).length, 0);
  assert.equal(tromboneFingerings(73).length, 0);
});

test('standard positions match the usual chart', () => {
  const chart = { 40: 7, 41: 6, 46: 1, 47: 7, 48: 6, 52: 2, 53: 1, 54: 5, 55: 4, 58: 1, 59: 4, 60: 3, 62: 1, 64: 2, 65: 1, 66: 3, 67: 2, 68: 3, 69: 2, 70: 1, 72: 1 };
  for (const [m, n] of Object.entries(chart)) assert.equal(pos(+m)[0], n, `${m}`);
  assert.deepEqual(pos(65), [1, 4, 6]); // Wikipedia: F4 in 1st, 4th or 6th
  assert.deepEqual(pos(68), [3, 5, 1]); // A♭4: 3rd; the flat 7th partial in 1st comes last
  assert.match(tromboneFingerings(68)[2].tip, /flat/);
});

test('same position: the partials in that position', () => {
  assert.deepEqual(samePosition(46, 1), [53, 58, 62, 65, 68, 70, 72]);
  assert.deepEqual(samePosition(40, 7), [47, 52, 56, 59, 62, 64, 66]);
});

test('trombones in the view: bass clef at pitch, treble-clef B♭ part a 9th up', () => {
  assert.deepEqual(instrumentsOf('trombone').map((i) => i.id), ['tbn', 'tbn-tc']);
  const v = hornView({ instrumentId: 'tbn', pitch: 'written', rootPc: 10, modeId: 'ionian' });
  assert.equal(v.cells[0].midi, 40);
  assert.equal(v.cells.at(-1).midi, 72);
  assert.equal(v.inst.bassClef, true);
  const t = hornView({ instrumentId: 'tbn-tc', pitch: 'written', rootPc: 10, modeId: 'ionian' });
  assert.equal(t.key.name, 'C');
  assert.equal(t.cells[0].midi, 54);
  assert.equal(t.cells[0].sound, 40);
});
