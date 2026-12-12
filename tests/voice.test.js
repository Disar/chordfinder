import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VOICES, voiceFamily } from '../ui/voice.js';
import { instrumentsOf, familyOf, hornView, guideLine, chordLayer, soundsLine } from '../ui/horn.js';
import { spellKey, modeById, suggest } from '../ui/theory.js';

const voices = instrumentsOf('voice');

test('six voice types, two octaves each, high to low', () => {
  assert.deepEqual(voices.map((v) => v.voice), ['soprano', 'mezzo', 'alto', 'tenor', 'baritone', 'bass']);
  const lows = Object.values(VOICES).map((v) => v.low);
  for (let i = 1; i < lows.length; i++) assert.ok(lows[i] < lows[i - 1]);
  for (const v of Object.values(VOICES)) {
    assert.equal(v.high - v.low, 24);
    assert.ok(v.low < v.passaggi[0] && v.passaggi[0] < v.passaggi[1] && v.passaggi[1] < v.high);
  }
});

test('tenor reads treble an octave up; baritone and bass read bass clef', () => {
  const by = Object.fromEntries(voices.map((v) => [v.voice, v]));
  assert.equal(by.tenor.shift, 12);
  assert.equal(soundsLine(by.tenor), 'sounds an octave lower than written');
  assert.deepEqual(familyOf(by.tenor).range, { low: 60, high: 84 }); // written C4–C6
  assert.ok(by.baritone.bassClef && by.bass.bassClef && !by.soprano.bassClef);
  for (const v of voices) assert.deepEqual(familyOf(v), voiceFamily(v.voice, v.shift));
});

test('registers rise through the range; the guide line stays inside it', () => {
  for (const v of voices) {
    const f = familyOf(v);
    const from = f.registers.map((r) => r.from);
    assert.equal(from[0], f.range.low);
    assert.ok(from[1] < from[2] && from[2] < f.range.high, v.id);
    const [lo, hi, mid] = f.line;
    assert.ok(f.range.low <= lo && lo < mid && mid < hi && hi <= f.range.high, v.id);
  }
});

test('the wind view works for every voice: grid in range, guide-tone line inside the line range', () => {
  const ion = modeById('ionian');
  for (const v of voices) for (const pc of [0, 5, 9]) {
    const h = hornView({ instrumentId: v.id, pitch: 'written', rootPc: pc, modeId: 'ionian' });
    const f = familyOf(v);
    assert.ok(h.cells.length > 0, v.id);
    for (const c of h.cells) assert.ok(c.midi >= f.range.low && c.midi <= f.range.high, `${v.id} ${c.midi}`);
    const key = spellKey(pc, ion);
    const chords = suggest({ rootPc: pc, modeId: 'ionian', color: 'seventh' }).scale.slice(0, 4);
    const line = guideLine(chords.map((c) => chordLayer(c, key, key)), v, 'written');
    for (const n of line) assert.ok(n.midi >= f.line[0] && n.midi <= f.line[1], `${v.id} ${pc}: ${n.midi}`);
  }
});
