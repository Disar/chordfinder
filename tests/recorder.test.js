import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REC_DIAGRAM, REC_HOLES, REC_MODELS, recFingerings, recFamily } from '../ui/recorder.js';
import { hornView, instrumentById, instrumentsOf, familyOf, soundsLine, guideLine, chordLayer } from '../ui/horn.js';
import { spellKey, modeById } from '../ui/theory.js';

const ids = REC_HOLES.map((h) => h.id);
const std = (m, model = 'baroque', fing = 0) => recFingerings(m, model, fing)[0];
const closed = (m, model) => new Set(std(m, model).keys);

test('every written note C4–D6 has a fingering of known holes, on both systems', () => {
  for (const { id } of REC_MODELS) {
    for (let m = 60; m <= 86; m++) {
      const f = recFingerings(m, id);
      assert.ok(f.length, `${id} ${m}`);
      for (const a of f) for (const k of [...a.keys, ...a.half]) assert.ok(ids.includes(k), `${k} on ${m}`);
    }
    assert.equal(recFingerings(59, id).length, 0);
    assert.equal(recFingerings(87, id).length, 0);
  }
});

test('thumb: closed to C5, off for C♯–D♯5, pinched from E5', () => {
  for (let m = 60; m <= 72; m++) assert.ok(closed(m).has('T') && !std(m).half.length, `${m} thumb closed`);
  for (let m = 73; m <= 75; m++) assert.ok(!closed(m).has('T') && !std(m).half.length, `${m} thumb off`);
  for (let m = 76; m <= 86; m++) assert.deepEqual(std(m).half, ['T'], `${m} thumb pinched`);
});

test('E5 and G5 repeat the low fingerings with the thumb pinched (F and F♯ vent differently)', () => {
  for (const { id } of REC_MODELS) {
    for (const m of [64, 67]) {
      assert.deepEqual([...std(m + 12, id).keys, 'T'].sort(), [...std(m, id).keys].sort(), `${id} ${m + 12}`);
    }
  }
});

test('the double holes: C♯ and D♯ cover only the small hole; baroque G♯ too', () => {
  assert.ok(closed(61).has('R4b') && !closed(61).has('R4a'));
  assert.ok(closed(63).has('R3b') && !closed(63).has('R3a'));
  assert.ok(closed(68).has('R3b') && !closed(68).has('R3a'));
  // Everywhere else a pair is covered whole or not at all.
  for (let m = 60; m <= 86; m++) {
    if ([61, 63, 68].includes(m)) continue;
    const c = closed(m);
    assert.equal(c.has('R3a'), c.has('R3b'), `${m} ring pair`);
    assert.equal(c.has('R4a'), c.has('R4b'), `${m} pinky pair`);
  }
});

test('German fingering differs only on F, F♯ and G♯ (and the octave above)', () => {
  const differ = [];
  for (let m = 60; m <= 86; m++) {
    if (JSON.stringify(std(m, 'baroque')) !== JSON.stringify(std(m, 'german'))) differ.push(m);
  }
  assert.deepEqual(differ, [65, 66, 68, 77, 78]);
  assert.deepEqual([...closed(65, 'german')].sort(), ['L1', 'L2', 'L3', 'R1', 'T']); // plain F
});

test('F recorders read the chart a 4th up', () => {
  assert.deepEqual(std(65, 'baroque', 5), std(60)); // alto F4 = soprano C4 fingering
  assert.equal(recFingerings(60, 'baroque', 5).length, 0);
  assert.deepEqual(recFamily(5).range, { low: 65, high: 91 });
});

test('diagram holes sit apart, inside the box', () => {
  const hs = Object.entries(REC_DIAGRAM.holes);
  assert.deepEqual(hs.map(([id]) => id), ids);
  for (const [id, [x, y, r]] of hs) {
    assert.ok(x - r >= 0 && x + r <= REC_DIAGRAM.w && y - r >= 0 && y + r <= REC_DIAGRAM.h, `${id} inside`);
  }
  for (let i = 0; i < hs.length; i++) {
    for (let j = i + 1; j < hs.length; j++) {
      const [a, [x1, y1, r1]] = hs[i], [b, [x2, y2, r2]] = hs[j];
      assert.ok(Math.hypot(x1 - x2, y1 - y2) > r1 + r2 + 2, `${a} / ${b} apart`);
    }
  }
});

test('recorders in the view: range, transposition, registers', () => {
  assert.deepEqual(instrumentsOf('recorder').map((i) => i.id), ['rec-soprano', 'rec-alto', 'rec-tenor']);
  assert.equal(soundsLine(instrumentById('rec-soprano')), 'sounds an octave higher than written');
  // Soprano, concert C: written C4–D6 sounding an octave up.
  const s = hornView({ instrumentId: 'rec-soprano', pitch: 'written', rootPc: 0, modeId: 'ionian' });
  assert.equal(s.cells[0].midi, 60);
  assert.equal(s.cells[0].sound, 72);
  assert.equal(s.cells.at(-1).midi, 86);
  assert.equal(s.cells.find((c) => c.midi === 74).register, 'mid');
  assert.equal(s.cells.find((c) => c.midi === 76).register, 'high');
  // Alto, written at pitch: F4–G6, F major keeps its key name.
  const a = hornView({ instrumentId: 'rec-alto', pitch: 'written', rootPc: 5, modeId: 'ionian' });
  assert.equal(a.key.name, 'F');
  assert.equal(a.cells[0].midi, 65);
  assert.equal(a.cells.at(-1).midi, 91);
  assert.equal(a.cells[0].register, 'low');
  assert.equal(a.cells.find((c) => c.midi === 81).register, 'high');
});

test('guide-tone line stays in the recorder range', () => {
  const mode = modeById('ionian');
  for (const id of ['rec-soprano', 'rec-alto', 'rec-tenor']) {
    const inst = instrumentById(id), { range } = familyOf(inst);
    for (let pc = 0; pc < 12; pc++) {
      const key = spellKey(pc, mode);
      const chords = [[0, 0, 'maj7'], [5, 9, 'min7'], [1, 2, 'min7'], [4, 7, 'dom7']]
        .map(([l, s, quality]) => ({ letter: (key.letter + l) % 7, pc: (pc + s) % 12, quality, source: null }));
      const v = hornView({ instrumentId: id, pitch: 'written', rootPc: pc, modeId: 'ionian' });
      const line = guideLine(chords.map((c) => chordLayer(c, key, v.key)), inst, 'written');
      for (const n of line) assert.ok(n.midi >= range.low && n.midi <= range.high, `${id} ${pc}: ${n.midi}`);
    }
  }
});
