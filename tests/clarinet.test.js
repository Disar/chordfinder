import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RANGE, CL_DIAGRAM, CL_KEYS, clarinetFingerings, parseCl } from '../ui/clarinet.js';
import { hornView, instrumentsOf } from '../ui/horn.js';

const ids = CL_KEYS.map((k) => k.id);
const keys = (m) => new Set(clarinetFingerings(m)[0].keys);
const FINGERS = ['L1', 'L2', 'L3', 'R1', 'R2', 'R3'];

test('WFG notation parses to keys', () => {
  assert.deepEqual(parseCl('T 123E|123'), ['Th', 'L1', 'L2', 'L3', 'LE', 'R1', 'R2', 'R3']);
  assert.deepEqual(parseCl('RT 123|123F'), ['Reg', 'Th', 'L1', 'L2', 'L3', 'R1', 'R2', 'R3', 'RF']);
  assert.deepEqual(parseCl('T 12-|4---'), ['Th', 'L1', 'L2', 'S4']);
  assert.deepEqual(parseCl('T 12Eb-|---'), ['Th', 'L1', 'L2', 'LEb']);
  assert.deepEqual(parseCl('T ---|34---'), ['Th', 'S3', 'S4']);
  assert.deepEqual(parseCl('G#---|---'), ['Gs']);
  assert.deepEqual(parseCl('R A---|---'), ['Reg', 'A']);
  assert.deepEqual(parseCl('RT -23|1-B-G#'), ['Reg', 'Th', 'L2', 'L3', 'R1', 'RB', 'RGs']);
  assert.deepEqual(parseCl('RT -23C#|---G#'), ['Reg', 'Th', 'L2', 'L3', 'Lcs', 'RGs']);
  assert.deepEqual(parseCl('---|---'), []);
});

test('every written note E3–G6 has a fingering of known keys', () => {
  for (let m = RANGE.low; m <= RANGE.high; m++) {
    const f = clarinetFingerings(m);
    assert.ok(f.length, `${m}`);
    for (const a of f) for (const k of a.keys) assert.ok(ids.includes(k), `${k} on ${m}`);
  }
  assert.equal(clarinetFingerings(51).length, 0);
  assert.equal(clarinetFingerings(92).length, 0);
});

test('the register key adds a 12th: clarion B4–C6 = chalumeau E3–F4 fingering + register key', () => {
  for (let m = 71; m <= 84; m++) {
    const low = clarinetFingerings(m - 19)[0].keys, high = clarinetFingerings(m)[0].keys;
    assert.deepEqual(high, ['Reg', ...low.filter((k) => k !== 'Reg')], `${m}`);
  }
});

test('chalumeau: all six fingers for E–G, throat notes open; no register key below B♭4', () => {
  for (let m = 52; m <= 57; m++) for (const f of FINGERS.slice(0, 5)) assert.ok(keys(m).has(f), `${m} ${f}`);
  assert.equal(keys(67).size, 0); // open G
  assert.deepEqual([...keys(69)], ['A']);
  assert.deepEqual([...keys(70)], ['Reg', 'A']); // throat B♭: A key + register key
  for (let m = 52; m < 70; m++) assert.ok(!keys(m).has('Reg'), `${m}`);
  for (let m = 71; m <= 91; m++) assert.ok(keys(m).has('Reg') && keys(m).has('Th'), `${m}`);
});

test('altissimo lifts the left index and vents with the G♯/D♯ pinky key', () => {
  for (let m = 85; m <= 91; m++) assert.ok(!keys(m).has('L1'), `${m}`);
  for (let m = 86; m <= 91; m++) assert.ok(keys(m).has('RGs'), `${m}`);
});

test('diagram: every key inside the box, none overlapping', () => {
  const box = (e) => (e.length === 3 ? [e[0] - e[2], e[1] - e[2], e[0] + e[2], e[1] + e[2]] : [e[0], e[1], e[0] + e[2], e[1] + e[3]]);
  const bs = ids.map((id) => [id, box(CL_DIAGRAM.holes[id])]);
  for (const [id, [x1, y1, x2, y2]] of bs) assert.ok(x1 >= 0 && y1 >= 0 && x2 <= CL_DIAGRAM.w && y2 <= CL_DIAGRAM.h, `${id} inside`);
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
    const [a, A] = bs[i], [b, B] = bs[j];
    assert.ok(A[2] <= B[0] || B[2] <= A[0] || A[3] <= B[1] || B[3] <= A[1], `${a} / ${b} overlap`);
  }
});

test('clarinets in the view: B♭ written a tone up, E3–G6', () => {
  assert.deepEqual(instrumentsOf('clarinet').map((i) => i.id), ['cl-bb', 'cl-a', 'cl-eb', 'cl-bass']);
  const v = hornView({ instrumentId: 'cl-bb', pitch: 'written', rootPc: 10, modeId: 'ionian' });
  assert.equal(v.key.name, 'C');
  assert.equal(v.cells[0].midi, 52);
  assert.equal(v.cells[0].sound, 50);
  assert.equal(v.cells.at(-1).midi, 91);
  assert.equal(v.cells.find((c) => c.midi === 70).register, 'low');
  assert.equal(v.cells.find((c) => c.midi === 71).register, 'mid');
  assert.equal(v.cells.find((c) => c.midi === 85).register, 'high');
  assert.equal(hornView({ instrumentId: 'cl-a', pitch: 'written', rootPc: 9, modeId: 'ionian' }).key.name, 'C');
});
