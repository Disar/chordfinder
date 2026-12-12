import { test } from 'node:test';
import assert from 'node:assert/strict';
import { voicing, voicingMidi, alternates, voiceLead, scalePositions, fretboardView, scaleRun, frettedById, stringMidi, BANJO_SHAPES } from '../ui/guitar.js';
import { QUALITIES, mod } from '../ui/theory.js';
import { SCALES } from '../ui/horn.js';

const BANJO = frettedById('banjo');
const LONG = BANJO.strings.slice(1);
const chord = (pc, quality) => ({ pc, quality, semis: QUALITIES[quality].iv.map(([x]) => x), name: `${pc}${quality}` });

test('open G tuning with the short 5th string', () => {
  assert.deepEqual(BANJO.strings, [67, 50, 55, 59, 62]);
  assert.equal(stringMidi(BANJO, 0, 0), 67);
  for (let f = 1; f <= 5; f++) assert.equal(stringMidi(BANJO, 0, f), null);
  assert.equal(stringMidi(BANJO, 0, 7), 69); // 7th fret on the 5th string = A
  assert.equal(stringMidi(BANJO, 1, 3), 53);
  const v = fretboardView({ instrumentId: 'banjo', rootPc: 7, modeId: 'ionian' });
  assert.equal(v.strings[0].cells[3].note, null);
  assert.equal(v.strings[0].cells[0].midi, 67);
});

test('chart shapes: all chord tones on the four long strings (a 7th may drop its 5th)', () => {
  for (const [quality, shapes] of Object.entries(BANJO_SHAPES)) {
    const semis = QUALITIES[quality].iv.map(([x]) => x);
    for (const [pc, shape] of Object.entries(shapes)) {
      const pcs = new Set([...shape].map((f, s) => mod(LONG[s] + +f, 12)));
      const tones = semis.map((x) => mod(+pc + x, 12)), fifth = mod(+pc + 7, 12);
      for (const p of pcs) assert.ok(tones.includes(p), `${quality} ${pc}: ${shape} has ${p}`);
      for (const t of tones) assert.ok(pcs.has(t) || (tones.length >= 4 && t === fifth), `${quality} ${pc}: ${shape} lacks ${t}`);
    }
  }
  assert.deepEqual(voicing(chord(7, 'maj'), 'banjo').frets, [0, 0, 0, 0, 0]); // open G
  assert.deepEqual(voicing(chord(2, 'maj'), 'banjo').frets, [-1, 0, 2, 3, 4]); // D: no G, 5th string muted
});

test('every quality gets a banjo shape in every key, chord tones only, 5th string open or muted', () => {
  for (const quality of Object.keys(QUALITIES)) for (let pc = 0; pc < 12; pc++) {
    const c = chord(pc, quality), v = voicing(c, 'banjo');
    assert.ok(v, `${quality} ${pc}`);
    assert.equal(v.frets.length, 5);
    assert.ok(v.frets[0] === 0 || v.frets[0] === -1);
    const tones = c.semis.map((x) => mod(pc + x, 12));
    for (const m of voicingMidi(v)) assert.ok(tones.includes(mod(m, 12)), `${quality} ${pc}: ${m}`);
  }
  assert.ok(alternates(chord(0, 'maj'), 'banjo').list.length >= 3);
  assert.equal(voiceLead([chord(7, 'maj'), chord(0, 'maj'), chord(2, 'dom7')], 'banjo').picks.length, 3);
});

test('positions skip the missing frets of the 5th string', () => {
  for (const sc of SCALES) for (let pc = 0; pc < 12; pc++) {
    for (const p of scalePositions({ instrumentId: 'banjo', rootPc: pc, modeId: 'ionian', scaleId: sc.id })) {
      for (const c of p.cells) {
        assert.equal(c.midi, stringMidi(BANJO, c.string, c.fret));
        if (c.string === 0) assert.ok(c.fret === 0 || c.fret > 5);
      }
      const ms = p.cells.map((c) => c.midi);
      assert.equal(new Set(ms).size, ms.length);
    }
  }
  assert.equal(scaleRun(fretboardView({ instrumentId: 'banjo', rootPc: 7, modeId: 'ionian' }))[0], 55);
});
