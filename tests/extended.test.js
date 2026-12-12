// 7-string guitar, baritone guitar and 5-string bass in the guitar view.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { voicing, voicings, alternates, voiceLead, voicingMidi, shapeTab, bassArpeggio, frettedById, TUNING } from '../ui/guitar.js';
import { QUALITIES, spellKey, modeById, mod } from '../ui/theory.js';
import { chordLayer } from '../ui/horn.js';

const chord = (pc, quality) => ({ pc, quality, semis: QUALITIES[quality].iv.map(([x]) => x), name: `${pc}${quality}` });
const tonesOf = (c) => c.semis.map((x) => mod(c.pc + x, 12));

test('tunings: low B added below the guitar and the bass; baritone = guitar a 4th down', () => {
  assert.deepEqual(frettedById('seven').strings, [35, ...TUNING]);
  assert.deepEqual(frettedById('bass5').strings, [23, ...frettedById('bass').strings]);
  assert.deepEqual(frettedById('baritone').strings, TUNING.map((m) => m - 5));
  for (const id of ['seven', 'baritone', 'bass5']) assert.equal(frettedById(id).written, 12);
  assert.ok(frettedById('seven').chords && frettedById('baritone').chords && !frettedById('bass5').chords);
});

test('every quality gets a shape in every key: chord tones only, root in the bass', () => {
  for (const id of ['seven', 'baritone']) for (const quality of Object.keys(QUALITIES)) for (let pc = 0; pc < 12; pc++) {
    const c = chord(pc, quality), v = voicing(c, id), where = `${id} ${quality} ${pc}`;
    assert.ok(v, where);
    assert.equal(v.frets.length, 6 + (id === 'seven'), where);
    const notes = voicingMidi(v);
    assert.equal(mod(notes[0], 12), pc, `${where}: root in the bass`);
    for (const m of notes) assert.ok(tonesOf(c).includes(mod(m, 12)), `${where}: ${m}`);
    for (const a of alternates(c, id).list) assert.equal(mod(voicingMidi(a)[0], 12), pc, where);
  }
});

test('the 7-string plays the open chords on its top six strings, low B muted', () => {
  assert.equal(voicing(chord(0, 'maj'), 'seven').frets.join(','), '-1,-1,3,2,0,1,0');
  assert.equal(voicing(chord(4, 'min'), 'seven').frets.join(','), '-1,0,2,2,0,0,0');
  // Shapes rooted on the low B string exist (E-shape barre a string lower).
  assert.ok(voicings(chord(0, 'maj'), 'seven').some((v) => v.frets[0] === 1));
});

test('baritone shapes are the guitar shapes a 4th up the chart, sounding a 4th lower', () => {
  for (const quality of Object.keys(QUALITIES)) for (let pc = 0; pc < 12; pc++) {
    const b = voicing(chord(pc, quality), 'baritone'), g = voicing(chord(mod(pc + 5, 12), quality), 'guitar');
    if (!g.open) continue;
    assert.deepEqual(b.frets, g.frets, `${quality} ${pc}`);
    assert.deepEqual(voicingMidi(b), voicingMidi(g).map((m) => m - 5));
  }
  // B on baritone = the guitar's E shape.
  assert.equal(voicing(chord(11, 'maj'), 'baritone').frets.join(''), '022100');
});

test('voice-led progressions and shape tabs work on the new tunings', () => {
  const ion = modeById('ionian'), k = spellKey(0, ion);
  const prog = [chord(0, 'maj'), chord(9, 'min'), chord(5, 'maj'), chord(7, 'dom7')];
  for (const id of ['seven', 'baritone']) {
    const { alts, picks } = voiceLead(prog, id);
    picks.forEach((p, i) => {
      const v = alts[i].list[p];
      for (const n of shapeTab(v, chordLayer(prog[i], k, k))) assert.equal(n.midi, v.strings[n.string] + n.fret);
    });
  }
});

test('5-string bass arpeggios start on the low B string when the root is close', () => {
  const ion = modeById('ionian'), strings = frettedById('bass5').strings;
  for (let pc = 0; pc < 12; pc++) {
    const k = spellKey(pc, ion), c = chord(pc, 'dom7');
    const notes = bassArpeggio(chordLayer(c, k, k), strings);
    assert.equal(notes.length, 4);
    assert.equal(mod(notes[0].midi, 12), pc);
    assert.ok(notes[0].fret <= 4 && notes[0].string <= 2, `${pc}`);
    notes.forEach((n, i) => {
      assert.equal(n.midi, strings[n.string] + n.fret);
      if (i) assert.ok(n.midi > notes[i - 1].midi);
    });
  }
  // C: B string, 1st fret (C1).
  const k = spellKey(0, ion);
  assert.deepEqual([bassArpeggio(chordLayer(chord(0, 'maj'), k, k), strings)[0].string, bassArpeggio(chordLayer(chord(0, 'maj'), k, k), strings)[0].fret], [0, 1]);
});
