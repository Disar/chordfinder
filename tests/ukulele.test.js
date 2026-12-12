import { test } from 'node:test';
import assert from 'node:assert/strict';
import { voicing, voicings, alternates, voiceLead, voicingMidi, shapeTab, scalePositions, positionTab, fretboardView, scaleRun, frettedById, UKE_SHAPES, shapeInPosition } from '../ui/guitar.js';
import { QUALITIES, buildChord, spellKey, modeById, mod } from '../ui/theory.js';
import { chordLayer } from '../ui/horn.js';

const UKE = frettedById('ukulele').strings;
const key = spellKey(0, modeById('ionian'));
const chord = (pc, quality) => {
  const q = QUALITIES[quality];
  return { pc, quality, semis: q.iv.map(([x]) => x), name: `${pc}${quality}` };
};

test('ukulele tuning: G C E A, high G (re-entrant)', () => {
  assert.deepEqual(UKE, [67, 60, 64, 69]);
  assert.equal(frettedById('ukulele').written, 0);
});

test('every chart shape holds exactly the chord tones (all of them)', () => {
  for (const [quality, shapes] of Object.entries(UKE_SHAPES)) {
    const semis = QUALITIES[quality].iv.map(([x]) => x);
    for (const [pc, shape] of Object.entries(shapes)) {
      const pcs = [...shape].map((f, s) => mod(UKE[s] + +f, 12));
      const tones = semis.map((x) => mod(+pc + x, 12));
      assert.deepEqual([...new Set(pcs)].sort((a, b) => a - b), [...new Set(tones)].sort((a, b) => a - b), `${quality} ${pc}: ${shape}`);
    }
  }
});

test('the chart covers major, minor, 7, m7 and maj7 in all 12 keys', () => {
  for (const q of ['maj', 'min', 'dom7', 'min7', 'maj7']) assert.equal(Object.keys(UKE_SHAPES[q]).length, 12, q);
  assert.equal(voicing(chord(0, 'maj'), 'ukulele').frets.join(''), '0003');
  assert.equal(voicing(chord(9, 'min'), 'ukulele').frets.join(''), '2000');
  assert.equal(voicing(chord(7, 'dom7'), 'ukulele').frets.join(''), '0212');
});

test('every chord quality gets a ukulele shape in every key: 4 strings, chord tones, playable', () => {
  for (const quality of Object.keys(QUALITIES)) {
    for (let pc = 0; pc < 12; pc++) {
      const c = chord(pc, quality), v = voicing(c, 'ukulele');
      assert.ok(v, `${quality} ${pc}`);
      assert.equal(v.frets.length, 4);
      assert.ok(v.frets.every((f) => f >= 0), `${quality} ${pc}: no muted strings`);
      const tones = c.semis.map((x) => mod(pc + x, 12));
      for (const m of voicingMidi(v)) assert.ok(tones.includes(mod(m, 12)), `${quality} ${pc}: ${m}`);
      const fretted = v.frets.filter((f) => f > 0);
      if (fretted.length) assert.ok(Math.max(...fretted) - Math.min(...fretted) <= 3, `${quality} ${pc}: span`);
      assert.ok(v.fingers <= 4);
    }
  }
});

test('voicingMidi follows the strings (high G first), not pitch order', () => {
  assert.deepEqual(voicingMidi(voicing(chord(0, 'maj'), 'ukulele')), [67, 60, 64, 72]);
});

test('alternates and voice leading work on ukulele', () => {
  const a = alternates(chord(0, 'maj'), 'ukulele');
  assert.ok(a.list.length >= 3);
  assert.equal(a.list[a.best].frets.join(''), '0003');
  const prog = [chord(0, 'maj'), chord(9, 'min'), chord(5, 'maj'), chord(7, 'maj')];
  const vl = voiceLead(prog, 'ukulele');
  assert.equal(vl.picks.length, 4);
  // Guitar shapes are unaffected.
  assert.equal(voicing(chord(0, 'maj')).frets.join(''), '-1,3,2,0,1,0'.split(',').map(Number).join(''));
});

test('staff: ukulele shapes are written at pitch', () => {
  const c = { letter: 0, pc: 0, quality: 'maj', source: null };
  const notes = shapeTab(voicing(chord(0, 'maj'), 'ukulele'), chordLayer(c, key, key));
  assert.deepEqual(notes.map((n) => n.octave), [4, 4, 4, 5]); // G4 C4 E4 C5
});

test('positions: 4-fret boxes, each scale note once, inside the box', () => {
  const ps = scalePositions({ instrumentId: 'ukulele', rootPc: 0, modeId: 'ionian' });
  assert.equal(ps.length, 7);
  assert.equal(ps[0].lo, 0); // C on the C string, open
  for (const p of ps) {
    assert.equal(p.hi - p.lo, 3);
    assert.ok(p.cells.every((c) => c.fret >= p.lo && c.fret <= p.hi));
    const ms = p.cells.map((c) => c.midi);
    assert.deepEqual(ms, [...ms].sort((a, b) => a - b));
    assert.equal(new Set(ms).size, ms.length);
    assert.ok(ms.length >= 7, `position ${p.n}: ${ms.length} notes`);
  }
  const v = fretboardView({ instrumentId: 'ukulele', rootPc: 0, modeId: 'ionian' });
  assert.ok(positionTab(v, ps[0]).every((n) => n.octave >= 4));
  const pent = scalePositions({ instrumentId: 'ukulele', rootPc: 9, modeId: 'aeolian', scaleId: 'minpent' });
  assert.equal(pent.length, 5);
  const blues = scalePositions({ instrumentId: 'ukulele', rootPc: 9, modeId: 'aeolian', scaleId: 'blues' });
  assert.equal(blues.length, 5);
  assert.ok(blues.some((p) => p.cells.some((c) => c.blue)));
  assert.ok(shapeInPosition(chord(7, 'maj'), ps[3], 'ukulele'));
});

test('play scale starts on the lowest tonic (C string)', () => {
  const v = fretboardView({ instrumentId: 'ukulele', rootPc: 0, modeId: 'ionian' });
  assert.equal(scaleRun(v)[0], 60);
});

void voicings; void buildChord;

test('low-G ukulele: same shapes, G string an octave down; positions cover every scale note', async () => {
  const { frettedById, voicing, voicingMidi, scalePositions } = await import('../ui/guitar.js');
  const { spellKey, modeById, buildChord } = await import('../ui/theory.js');
  assert.deepEqual(frettedById('ukulele-low').strings, [55, 60, 64, 69]);
  const ion = modeById('ionian');
  for (const pc of [0, 7, 5, 2]) {
    const k = spellKey(pc, ion);
    for (const tok of ['I', 'ii', 'IV', 'V', 'vi']) {
      const c = buildChord(k, ion, tok, {});
      const hi = voicing(c, 'ukulele'), lo = voicing(c, 'ukulele-low');
      assert.deepEqual(lo.frets, hi.frets);
      const mh = voicingMidi(hi), ml = voicingMidi(lo);
      if (hi.frets[0] !== null) assert.equal(mh.find((m) => m >= 67 && (m - 67) === hi.frets[0]) - 12, ml.find((m) => m - 55 === lo.frets[0]));
    }
    for (const p of scalePositions({ instrumentId: 'ukulele-low', rootPc: pc, modeId: 'ionian' })) {
      assert.equal(new Set(p.cells.map((x) => x.midi % 12)).size, 7, `pos ${p.n}`);
    }
  }
});
