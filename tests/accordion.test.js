// Accordion: the 120-bass Stradella left hand in the piano view.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLUMNS, C_COLUMN, MARKED, ROWS, buttonPcs, columnOf, stradella, bassMidi, chordMidis, ACCORDION } from '../ui/accordion.js';
import { voicingsFor, colorChord } from '../ui/piano.js';
import { spellKey, modeById, buildChord, mod } from '../ui/theory.js';

const name = (c) => 'CDEFGAB'[c.letter] + (c.acc < 0 ? '♭'.repeat(-c.acc) : '♯'.repeat(c.acc));

test('20 columns in fifths, B𝄫 to A♯, C in the middle, A♭ and E marked', () => {
  assert.equal(COLUMNS.length, 20);
  assert.equal(name(COLUMNS[0]), 'B♭♭');
  assert.equal(name(COLUMNS[19]), 'A♯');
  assert.equal(name(COLUMNS[C_COLUMN]), 'C');
  for (let i = 1; i < 20; i++) assert.equal(mod(COLUMNS[i].pc - COLUMNS[i - 1].pc, 12), 7);
  assert.deepEqual(MARKED.map((i) => name(COLUMNS[i])), ['A♭', 'C', 'E']);
});

test('buttons: counterbass a major 3rd up, three-note chords, no 5th on 7th and dim', () => {
  assert.deepEqual(ROWS.map((r) => r.id), ['cb', 'b', 'M', 'm', '7', 'd']);
  const c = C_COLUMN;
  assert.deepEqual(buttonPcs('cb', c), [4]);
  assert.deepEqual(buttonPcs('M', c), [0, 4, 7]);
  assert.deepEqual(buttonPcs('m', c), [0, 3, 7]);
  assert.deepEqual(buttonPcs('7', c), [0, 4, 10]);
  assert.deepEqual(buttonPcs('d', c), [0, 3, 9]);
});

test('chord recipes: one bass + one chord button', () => {
  const r = (ivs) => { const s = stradella(ivs.map((x) => ({ pc: mod(x + 2, 12) }))); // in D
    return [name(COLUMNS[s.bass]), s.chord && `${name(COLUMNS[s.chord.col])}${s.chord.row}`, s.rest]; };
  assert.deepEqual(r([0, 4, 7]), ['D', 'DM', []]);
  assert.deepEqual(r([0, 3, 7]), ['D', 'Dm', []]);
  assert.deepEqual(r([0, 4, 7, 10]), ['D', 'D7', []]);
  assert.deepEqual(r([0, 4, 7, 11]), ['D', 'F♯m', []]);  // maj7: the minor chord on the 3rd
  assert.deepEqual(r([0, 3, 7, 10]), ['D', 'FM', []]);   // m7: the major chord on ♭3
  assert.deepEqual(r([0, 3, 6, 10]), ['D', 'Fm', []]);   // ø7: the minor chord on ♭3
  assert.deepEqual(r([0, 3, 6, 9]), ['D', 'Dd', []]);
  assert.deepEqual(r([0, 4, 7, 10, 2]), ['D', 'D7', [4]]); // D9: the 9th for the right hand (5th optional)
  assert.deepEqual(r([0, 5, 7]), ['D', null, [7, 9]]);       // sus4: right hand
});

test('spelling picks the column: E♭ bass vs D♯', () => {
  assert.equal(name(COLUMNS[columnOf(3, { letter: 2, acc: -1 })]), 'E♭');
  assert.equal(name(COLUMNS[columnOf(3, { letter: 1, acc: 1 })]), 'D♯');
  assert.equal(name(COLUMNS[columnOf(3)]), 'E♭'); // nearest C
});

test('reed octaves and the voicing: bass E2–D♯3, chord F♯3–F4, right hand on the 41 keys', () => {
  for (let pc = 0; pc < 12; pc++) { const m = bassMidi(pc); assert.ok(m >= 40 && m < 52 && m % 12 === pc); }
  for (const c of COLUMNS) for (const m of chordMidis('7', c.i)) assert.ok(m >= 54 && m < 66);
  const ion = modeById('ionian');
  for (const pc of [0, 5, 10]) {
    const k = spellKey(pc, ion);
    for (const [tok, color] of [['I', 'seventh'], ['ii', 'seventh'], ['V', 'seventh'], ['vi', 'triad']]) {
      const cc = colorChord(buildChord(k, ion, tok, { color }), k, { ext: '9' });
      for (const v of voicingsFor(cc, 'acc')) {
        const bass = v.notes.filter((n) => n.hand === 'B'), rh = v.notes.filter((n) => n.hand === 'R');
        assert.equal(bass.length, 1);
        assert.equal(bass[0].pc, cc.tones.find((t) => t.deg === 1).pc);
        for (const n of rh) assert.ok(n.midi >= ACCORDION.lo && n.midi <= ACCORDION.hi, `${cc.name} ${n.midi}`);
        assert.ok(v.buttons);
      }
    }
  }
});
