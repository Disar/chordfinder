// Violin, viola, cello and double bass in the guitar view.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frettedById, scalePositions, fingerNumber, fretboardView, bassArpeggio } from '../ui/guitar.js';
import { CLEFS, layoutStaff } from '../ui/staff.js';
import { spellKey, modeById, buildChord } from '../ui/theory.js';
import { chordLayer } from '../ui/horn.js';

const BOWED = ['violin', 'viola', 'cello', 'dbass'];

test('tunings in fifths (bass in fourths), clefs, no chord shapes', () => {
  assert.deepEqual(frettedById('violin').strings, [55, 62, 69, 76]); // G3 D4 A4 E5
  assert.deepEqual(frettedById('viola').strings, [48, 55, 62, 69]);  // C3 G3 D4 A4
  assert.deepEqual(frettedById('cello').strings, [36, 43, 50, 57]);  // C2 G2 D3 A3
  assert.deepEqual(frettedById('dbass').strings, [28, 33, 38, 43]);  // E1 A1 D2 G2
  assert.deepEqual(BOWED.map((id) => frettedById(id).clef), ['treble', 'alto', 'bass', 'bass']);
  for (const id of BOWED) {
    const i = frettedById(id);
    assert.ok(i.fretless && !i.chords, id);
    assert.equal(i.written, id === 'dbass' ? 12 : 0); // the double bass sounds an octave lower
  }
});

test('violin 1st position in G major: one finger per scale note, open strings 0', () => {
  const inst = frettedById('violin');
  const p = scalePositions({ instrumentId: 'violin', rootPc: 7, modeId: 'ionian' })[0];
  const per = [0, 1, 2, 3].map((s) => p.cells.filter((c) => c.string === s).map((c) => fingerNumber(inst, p, c)).join(''));
  assert.deepEqual(per, ['0123', '0123', '0123', '0123']);
  // A string: C♮ with a low 2nd finger (fret 3), D with the 3rd (fret 5).
  const a = p.cells.filter((c) => c.string === 2).map((c) => c.fret);
  assert.deepEqual(a, [0, 2, 3, 5]);
});

test('cello: a finger per half step; double bass 1-2-4 over a whole step', () => {
  const cello = frettedById('cello'), bass = frettedById('dbass');
  const pos = { lo: 2, hi: 5, cells: [] };
  assert.deepEqual([2, 3, 4, 5].map((fret) => fingerNumber(cello, pos, { string: 0, fret })), [1, 2, 3, 4]);
  const bpos = { lo: 2, hi: 4, cells: [] };
  assert.deepEqual([2, 3, 4].map((fret) => fingerNumber(bass, bpos, { string: 0, fret })), [1, 2, 4]);
  assert.equal(fingerNumber(bass, bpos, { string: 0, fret: 0 }), 0);
  assert.equal(fingerNumber(bass, bpos, { string: 0, fret: 7 }), null);
  assert.equal(fingerNumber(frettedById('guitar'), bpos, { string: 0, fret: 2 }), null);
});

test('every position is fingerable: each spot inside gets a finger 1–4 (or 0 open)', () => {
  for (const id of BOWED) for (const pc of [0, 2, 7, 10]) for (const modeId of ['ionian', 'aeolian']) {
    const inst = frettedById(id);
    for (const p of scalePositions({ instrumentId: id, rootPc: pc, modeId })) for (const c of p.cells) {
      const f = fingerNumber(inst, p, c);
      assert.ok(f !== null && f >= 0 && f <= 4, `${id} ${pc} ${modeId} p${p.n} ${c.string}:${c.fret} → ${f}`);
    }
  }
});

test('alto clef: middle line C4, key signatures in place', () => {
  assert.equal(CLEFS.alto.glyph, '𝄡');
  const g = layoutStaff({ clef: 'alto', sig: 1, bars: [{ notes: [{ letter: 0, acc: 0, octave: 4 }] }] });
  // Middle C on the middle line.
  assert.equal(g.notes[0].y, g.lines[2]);
  // F♯ of the signature on the 4th line up (F4 = 7 steps above F3).
  assert.equal(CLEFS.alto.sharps[0], 7);
  assert.equal(CLEFS.alto.flats[0], 3); // B♭3 on the 2nd line
});

test('bass arpeggios on cello and double bass start low', () => {
  const ion = modeById('ionian');
  for (const id of ['cello', 'dbass']) {
    const strings = frettedById(id).strings;
    const k = spellKey(2, ion), c = buildChord(k, ion, 'I', {});
    const notes = bassArpeggio(chordLayer(c, k, k), strings);
    assert.equal(notes[0].midi % 12, 2, id);
    assert.ok(notes[0].string <= 1, id);
  }
});

test('arpeggios are spelled at each instrument’s written pitch (violin at pitch)', () => {
  const ion = modeById('ionian'), k = spellKey(7, ion), c = buildChord(k, ion, 'I', {});
  const v = frettedById('violin');
  const [root] = bassArpeggio(chordLayer(c, k, k), v.strings, v.written);
  assert.deepEqual([root.letter, root.octave, root.midi], [4, 3, 55]); // G3, open G string
});
