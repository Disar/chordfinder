import { test } from 'node:test';
import assert from 'node:assert/strict';
import { voicing, alternates, voiceLead, voicingMidi, shapeTab, scalePositions, fretboardView, scaleRun, frettedById, MANDO_SHAPES } from '../ui/guitar.js';
import { QUALITIES, spellKey, modeById, mod } from '../ui/theory.js';
import { chordLayer, SCALES } from '../ui/horn.js';

const MANDO = frettedById('mandolin').strings;
const chord = (pc, quality) => ({ pc, quality, semis: QUALITIES[quality].iv.map(([x]) => x), name: `${pc}${quality}` });

test('mandolin tuning: G D A E in fifths, written at pitch', () => {
  assert.deepEqual(MANDO, [55, 62, 69, 76]);
  assert.equal(frettedById('mandolin').written, 0);
});

test('every chart shape holds only chord tones, all of them (the 5th may go from a 7th chord)', () => {
  for (const [quality, shapes] of Object.entries(MANDO_SHAPES)) {
    const semis = QUALITIES[quality].iv.map(([x]) => x);
    for (const [pc, shape] of Object.entries(shapes)) {
      const pcs = new Set([...shape].map((f, s) => mod(MANDO[s] + +f, 12)));
      const tones = semis.map((x) => mod(+pc + x, 12)), fifth = mod(+pc + 7, 12);
      for (const p of pcs) assert.ok(tones.includes(p), `${quality} ${pc}: ${shape} has ${p}`);
      for (const t of tones) assert.ok(pcs.has(t) || (tones.length >= 4 && t === fifth), `${quality} ${pc}: ${shape} lacks ${t}`);
    }
  }
  assert.equal(voicing(chord(7, 'maj'), 'mandolin').frets.join(''), '0023');
  assert.equal(voicing(chord(2, 'maj'), 'mandolin').frets.join(''), '2002');
});

test('every chord quality gets a mandolin shape in every key', () => {
  for (const quality of Object.keys(QUALITIES)) for (let pc = 0; pc < 12; pc++) {
    const c = chord(pc, quality), v = voicing(c, 'mandolin');
    assert.ok(v, `${quality} ${pc}`);
    assert.equal(v.frets.length, 4);
    const tones = c.semis.map((x) => mod(pc + x, 12));
    for (const m of voicingMidi(v)) assert.ok(tones.includes(mod(m, 12)), `${quality} ${pc}: ${m}`);
    const fretted = v.frets.filter((f) => f > 0);
    if (fretted.length) assert.ok(Math.max(...fretted) - Math.min(...fretted) <= 4, `${quality} ${pc}: span`);
  }
});

test('alternates, voice leading and staff on mandolin', () => {
  const a = alternates(chord(7, 'maj'), 'mandolin');
  assert.ok(a.list.length >= 3);
  assert.equal(voiceLead([chord(7, 'maj'), chord(0, 'maj'), chord(2, 'maj')], 'mandolin').picks.length, 3);
  const key = spellKey(7, modeById('ionian'));
  const notes = shapeTab(voicing(chord(7, 'maj'), 'mandolin'), chordLayer({ letter: 4, pc: 7, quality: 'maj', source: null }, key, key));
  assert.deepEqual(notes.map((n) => n.octave), [3, 4, 4, 5]); // G3 D4 B4 G5, at pitch
});

test('positions: 7-fret boxes, every scale note once, low to high', () => {
  for (const sc of SCALES) for (let pc = 0; pc < 12; pc++) {
    const ps = scalePositions({ instrumentId: 'mandolin', rootPc: pc, modeId: 'dorian', scaleId: sc.id });
    for (const p of ps) {
      assert.equal(p.hi - p.lo, 6);
      const ms = p.cells.map((c) => c.midi);
      assert.deepEqual(ms, [...ms].sort((a, b) => a - b));
      assert.equal(new Set(ms).size, ms.length);
      // A box spans the four strings with no gap: two octaves and more.
      assert.ok(ms.at(-1) - ms[0] >= 24, `${sc.id} ${pc} p${p.n}`);
    }
  }
  const v = fretboardView({ instrumentId: 'mandolin', rootPc: 7, modeId: 'ionian' });
  assert.equal(scaleRun(v)[0], 55);
});
