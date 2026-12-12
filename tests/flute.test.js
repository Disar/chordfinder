import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RANGE, FL_DIAGRAM, FL_KEYS, fluteFingerings, parseWfg, fluteFamily } from '../ui/flute.js';
import { hornView, instrumentById, instrumentsOf, familyOf } from '../ui/horn.js';

const ids = FL_KEYS.map((k) => k.id);
const keys = (m) => new Set(fluteFingerings(m)[0].keys);

test('WFG notation parses to keys', () => {
  assert.deepEqual(parseWfg('T 123|123C#'), ['Th', 'L1', 'L2', 'L3', 'R1', 'R2', 'R3', 'Cs']);
  assert.deepEqual(parseWfg('Bb 1--|---Eb'), ['ThBb', 'L1', 'Eb']);
  assert.deepEqual(parseWfg('T 123G#|---Eb'), ['Th', 'L1', 'L2', 'L3', 'Gs', 'Eb']);
  assert.deepEqual(parseWfg('T 1--|Bb---Eb'), ['Th', 'L1', 'BbTr', 'Eb']);
  assert.deepEqual(parseWfg('T ---|1D--'), ['Th', 'R1', 'DTr']);
  assert.deepEqual(parseWfg('B 1-3|--D#-'), ['Th', 'L1', 'L3', 'DsTr']);
  assert.deepEqual(parseWfg('123G#|1--'), ['L1', 'L2', 'L3', 'Gs', 'R1']);
});

test('every written note C4–C7 has a fingering of known keys', () => {
  for (let m = RANGE.low; m <= RANGE.high; m++) {
    const f = fluteFingerings(m);
    assert.ok(f.length, `${m}`);
    for (const a of f) for (const k of a.keys) assert.ok(ids.includes(k), `${k} on ${m}`);
  }
  assert.equal(fluteFingerings(59).length, 0);
  assert.equal(fluteFingerings(97).length, 0);
});

test('first octave: all closed for low C/D, E♭ key for most notes, thumb off for C and C♯', () => {
  for (const m of [60, 61, 62]) for (const k of ['Th', 'L1', 'L2', 'L3', 'R1', 'R2', 'R3']) assert.ok(keys(m).has(k), `${m} ${k}`);
  assert.ok(keys(60).has('C') && keys(61).has('Cs') && !keys(62).has('Eb'));
  for (let m = 63; m <= 73; m++) assert.ok(keys(m).has('Eb'), `${m} uses the E♭ key`);
  assert.ok(!keys(72).has('Th') && !keys(73).has('Th'));
  assert.deepEqual([...keys(73)], ['Eb']); // C♯5: almost everything open
});

test('second octave E–C♯ repeats the first; D and E♭ lift the left index', () => {
  for (let m = 76; m <= 85; m++) assert.deepEqual(fluteFingerings(m), fluteFingerings(m - 12), `${m}`);
  assert.ok(!keys(74).has('L1') && keys(74).has('L2'));
  assert.ok(!keys(75).has('L1') && keys(75).has('Eb'));
});

test('third octave uses trill keys for B♭6 and B6', () => {
  assert.ok(keys(94).has('DTr'));
  assert.ok(keys(95).has('DsTr'));
  assert.ok(!keys(91).has('Th')); // G6 with the thumb off
});

test('diagram: every key inside the box, none overlapping', () => {
  const box = (e) => (e.length === 3 ? [e[0] - e[2], e[1] - e[2], e[0] + e[2], e[1] + e[2]] : [e[0], e[1], e[0] + e[2], e[1] + e[3]]);
  const bs = ids.map((id) => [id, box(FL_DIAGRAM.holes[id])]);
  for (const [id, [x1, y1, x2, y2]] of bs) assert.ok(x1 >= 0 && y1 >= 0 && x2 <= FL_DIAGRAM.w && y2 <= FL_DIAGRAM.h, `${id} inside`);
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
    const [a, A] = bs[i], [b, B] = bs[j];
    assert.ok(A[2] <= B[0] || B[2] <= A[0] || A[3] <= B[1] || B[3] <= A[1], `${a} / ${b} overlap`);
  }
});

test('flutes in the view: concert flute, piccolo an octave up from D, alto flute in G', () => {
  assert.deepEqual(instrumentsOf('flute').map((i) => i.id), ['flute', 'piccolo', 'altflute']);
  const f = hornView({ instrumentId: 'flute', pitch: 'written', rootPc: 0, modeId: 'ionian' });
  assert.equal(f.cells[0].midi, 60);
  assert.equal(f.cells.at(-1).midi, 96);
  assert.equal(f.cells.find((c) => c.midi === 74).register, 'mid');
  assert.equal(f.cells.find((c) => c.midi === 86).register, 'high');
  const p = hornView({ instrumentId: 'piccolo', pitch: 'written', rootPc: 0, modeId: 'ionian' });
  assert.equal(p.cells[0].midi, 62);
  assert.equal(p.cells[0].sound, 74);
  assert.equal(fluteFingerings(60, 62).length, 0);
  assert.deepEqual(familyOf(instrumentById('piccolo')).range, fluteFamily(62).range);
  assert.equal(hornView({ instrumentId: 'altflute', pitch: 'written', rootPc: 7, modeId: 'ionian' }).key.name, 'C');
});
