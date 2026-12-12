import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HOLES, OC_DIAGRAM, OC_RANGE, OC_MODELS, ocModel, holesOf, ocFingerings } from '../ui/ocarina.js';
import { hornView, instrumentById, instrumentsOf, registerOf, familyOf, guideLine, chordLayer, soundsLine } from '../ui/horn.js';
import { spellKey, modeById } from '../ui/theory.js';

const closed = (m) => new Set(ocFingerings(m)[0].keys);
const ids = HOLES.map((h) => h.id);

test('every written note A4–F6 has a fingering of known holes', () => {
  assert.deepEqual(OC_RANGE, familyOf(instrumentById('oc-alto')).range);
  for (let m = OC_RANGE.low; m <= OC_RANGE.high; m++) {
    const f = ocFingerings(m);
    assert.ok(f.length, `fingering for ${m}`);
    for (const a of f) for (const k of a.keys) assert.ok(ids.includes(k), `${k} on ${m}`);
  }
  assert.equal(ocFingerings(68).length, 0);
  assert.equal(ocFingerings(90).length, 0);
});

test('natural notes up from C5 lift holes one by one (each a subset of the last)', () => {
  const naturals = [72, 74, 76, 77, 79, 81, 83, 84, 86, 88, 89];
  for (let i = 1; i < naturals.length; i++) {
    const lo = closed(naturals[i - 1]), hi = closed(naturals[i]);
    assert.ok([...hi].every((h) => lo.has(h)), `${naturals[i]} only lifts holes`);
    assert.equal(lo.size - hi.size, 1, `${naturals[i]} lifts one hole`);
  }
});

test('sub-holes: only below C5, every main hole closed there', () => {
  assert.equal(closed(72).size, 10);
  for (let m = 69; m <= 71; m++) assert.equal([...closed(m)].filter((h) => !h.endsWith('sub')).length, 10);
  assert.deepEqual([...closed(69)].filter((h) => h.endsWith('sub')).sort(), ['Lsub', 'Rsub']);
  assert.ok(closed(71).has('Rsub') && !closed(71).has('Lsub'));
  // Sharps lean on the right sub-hole (C♯, D♯) or the right ring finger.
  assert.ok(closed(73).has('Rsub') && closed(75).has('Rsub'));
  for (const m of [78, 80, 82, 85, 87]) assert.ok(closed(m).has('Rr'), `${m} uses the right ring`);
});

test('thumbs come off at the top: LT for D6, RT for E6', () => {
  assert.ok(closed(84).has('LT') && closed(84).has('RT'));
  assert.ok(!closed(86).has('LT') && closed(86).has('RT'));
  assert.deepEqual([...closed(88)], ['Lp']);
  assert.equal(closed(89).size, 0);
});

test('diagram holes sit apart, inside the box', () => {
  const hs = Object.entries(OC_DIAGRAM.holes);
  assert.deepEqual(hs.map(([id]) => id).sort(), [...ids].sort());
  for (const [id, [x, y, r]] of hs) {
    assert.ok(x - r >= 0 && x + r <= OC_DIAGRAM.w && y - r >= 0 && y + r <= OC_DIAGRAM.h, `${id} inside`);
  }
  for (let i = 0; i < hs.length; i++) {
    for (let j = i + 1; j < hs.length; j++) {
      const [a, [x1, y1, r1]] = hs[i], [b, [x2, y2, r2]] = hs[j];
      assert.ok(Math.hypot(x1 - x2, y1 - y2) > r1 + r2 + 2, `${a} / ${b} apart`);
    }
  }
});

test('ocarina instruments: transposition and range in the view', () => {
  const fam = instrumentsOf('ocarina');
  assert.ok(fam.length >= 4 && fam.every((i) => i.gm === 79));
  const alto = instrumentById('oc-alto');
  assert.equal(soundsLine(alto), 'sounds as written');
  assert.equal(soundsLine(instrumentById('oc-tenor')), 'sounds an octave lower than written');
  // Alto C, concert C major: cells A4..F6 either way.
  const v = hornView({ instrumentId: 'oc-alto', pitch: 'written', rootPc: 0, modeId: 'ionian' });
  assert.equal(v.cells[0].midi, 69);
  assert.equal(v.cells.at(-1).midi, 89);
  assert.equal(v.cells[0].register, 'low');
  assert.equal(v.cells.find((c) => c.midi === 81).register, 'mid');
  assert.equal(v.cells.at(-1).register, 'high');
  // Alto G in concert G: written C major, sounding a 4th lower.
  const g = hornView({ instrumentId: 'oc-altog', pitch: 'written', rootPc: 7, modeId: 'ionian' });
  assert.equal(g.key.name, 'C');
  assert.equal(g.cells[0].sound, 64);
  // Soprano C sounds an octave up.
  const s = hornView({ instrumentId: 'oc-soprano', pitch: 'concert', rootPc: 0, modeId: 'ionian' });
  assert.equal(s.cells[0].midi, 81);
  assert.equal(registerOf(70, 'ocarina'), 'low');
  assert.equal(registerOf(86, 'ocarina'), 'high');
});

test('guide-tone line sits in the ocarina range (written C5–E6)', () => {
  const inst = instrumentById('oc-alto'), mode = modeById('ionian'), key = spellKey(0, mode);
  const chords = ['C', 'Am', 'F', 'G'].map((n, i) => ({ letter: [0, 5, 3, 4][i], pc: [0, 9, 5, 7][i], quality: n.endsWith('m') ? 'min7' : i === 3 ? 'dom7' : 'maj7', source: null }));
  const line = guideLine(chords.map((c) => chordLayer(c, key, key)), inst);
  for (const n of line) assert.ok(n.midi >= 72 && n.midi <= 88, `${n.midi} in range`);
});

// ---------------------------------------------------------------- models

const set = (m, model) => new Set(ocFingerings(m, model)[0].keys);
const half = (m, model) => ocFingerings(m, model)[0].half;

test('every model: a fingering for each note of its range, known holes only', () => {
  for (const model of OC_MODELS) {
    const ids = Object.keys(model.diagram.holes);
    for (let m = model.range.low; m <= model.range.high; m++) {
      const f = ocFingerings(m, model.id);
      assert.ok(f.length, `${model.id}: ${m}`);
      for (const a of f) for (const k of [...a.keys, ...a.half]) assert.ok(ids.includes(k), `${model.id}: ${k} on ${m}`);
    }
    assert.equal(ocFingerings(model.range.low - 1, model.id).length, 0);
    assert.equal(ocFingerings(model.range.high + 1, model.id).length, 0);
    // Registers start at the bottom of the range.
    assert.equal(model.registers[0].from, model.range.low);
  }
});

test('every model: going up the naturals never closes more holes', () => {
  const naturals = [72, 74, 76, 77, 79, 81, 83, 84, 86, 88, 89];
  for (const model of OC_MODELS) {
    const ns = naturals.filter((m) => m <= model.range.high);
    for (let i = 1; i < ns.length; i++) {
      const lo = set(ns[i - 1], model.id), hi = set(ns[i], model.id);
      // Transverse: each step lifts one hole. Pendants go by hole size and
      // cross-finger (D and E both close three holes), so only never more.
      if (model.id === '12' || model.id === '10') {
        assert.ok([...hi].every((h) => lo.has(h)), `${model.id}: ${ns[i]} only lifts`);
        assert.equal(lo.size - hi.size, 1, `${model.id}: ${ns[i]} lifts one hole`);
      } else assert.ok(hi.size <= lo.size, `${model.id}: ${ns[i]} closes no more holes`);
    }
  }
});

test('10-hole = 12-hole from C up, except C♯ and D♯ without sub-holes', () => {
  for (let m = 72; m <= 89; m++) {
    if (m === 73 || m === 75) continue;
    assert.deepEqual(set(m, '10'), set(m, '12'), `${m}`);
  }
  assert.deepEqual(half(73, '10'), ['Rp']);
  assert.ok(set(75, '10').has('Rp') && !set(75, '10').has('Rr'));
  assert.ok(!holesOf('10').some((h) => h.id.endsWith('sub')));
});

test('pendants: 4-hole = 6-hole without thumbs, C5–C6; half holes for C♯ and D♯', () => {
  for (let m = 72; m <= 84; m++) {
    const six = [...set(m, '6')].filter((h) => !h.endsWith('T')).sort();
    assert.deepEqual([...set(m, '4')].sort(), six, `${m}`);
    assert.deepEqual(half(m, '4'), half(m, '6'));
    assert.ok(set(m, '6').has('LT') && set(m, '6').has('RT'), `${m} thumbs down`);
  }
  assert.deepEqual(half(73, '6'), ['Ri']);
  assert.deepEqual(half(75, '6'), ['Rm']);
  assert.equal(set(72, '6').size, 6);
  assert.deepEqual([...set(86, '6')], ['LT']);
  assert.equal(set(88, '6').size, 0);
});

test('every model diagram: holes apart and inside the box', () => {
  for (const model of OC_MODELS) {
    const d = model.diagram, hs = Object.entries(d.holes);
    for (const [id, [x, y, r]] of hs) assert.ok(x - r >= 0 && x + r <= d.w && y - r >= 0 && y + r <= d.h, `${model.id} ${id} inside`);
    for (let i = 0; i < hs.length; i++) {
      for (let j = i + 1; j < hs.length; j++) {
        const [a, [x1, y1, r1]] = hs[i], [b, [x2, y2, r2]] = hs[j];
        assert.ok(Math.hypot(x1 - x2, y1 - y2) > r1 + r2 + 2, `${model.id}: ${a} / ${b} apart`);
      }
    }
  }
});

test('model sets the range in the view, and the guide line', () => {
  const v = hornView({ instrumentId: 'oc-alto', model: '4', pitch: 'written', rootPc: 0, modeId: 'ionian' });
  assert.equal(v.cells[0].midi, 72);
  assert.equal(v.cells.at(-1).midi, 84);
  assert.ok(v.cells.every((c) => c.register === 'low'));
  const six = hornView({ instrumentId: 'oc-alto', model: '6', pitch: 'written', rootPc: 0, modeId: 'ionian' });
  assert.equal(six.cells.at(-1).midi, 88);
  assert.equal(six.cells.find((c) => c.midi === 85).register, 'high');
  const inst = instrumentById('oc-alto'), mode = modeById('ionian'), key = spellKey(0, mode);
  const layers = [{ letter: 0, pc: 0, quality: 'maj7', source: null }, { letter: 4, pc: 7, quality: 'dom7', source: null }].map((c) => chordLayer(c, key, key));
  for (const n of guideLine(layers, inst, 'written', '4')) assert.ok(n.midi >= 72 && n.midi <= 84);
});

test('every model spans an octave, so its top octave holds every scale note in every key', () => {
  // app.js octaveWindow falls back to the top octave when no tonic has a
  // full octave above it in range (e.g. the 4-hole in G).
  for (const model of OC_MODELS) {
    assert.ok(model.range.high - model.range.low >= 12, model.id);
    for (const id of ['oc-alto', 'oc-altof', 'oc-altog']) {
      for (let pc = 0; pc < 12; pc++) {
        const v = hornView({ instrumentId: id, model: model.id, pitch: 'written', rootPc: pc, modeId: 'ionian' });
        const top = v.cells.at(-1).midi;
        const pcs = new Set(v.cells.filter((c) => c.inScale && c.midi >= top - 12).map((c) => c.pc));
        assert.equal(pcs.size, 7, `${model.id} ${id} ${pc}`);
      }
    }
  }
});
