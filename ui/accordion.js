// Piano accordion — pure. The 120-bass Stradella left hand: 20 columns in
// fifths (B𝄫 … A♯, C in the middle), six rows from the bellows outward:
// counterbass (a major 3rd above the column's bass), bass, major, minor,
// 7th, diminished. Chord buttons sound three notes; the 7th and diminished
// buttons leave out the 5th (Wikipedia, "Stradella bass system").
// Other chords combine a bass button with a chord button (standard
// accordion practice: Cmaj7 = C bass + Em, Cm7 = C bass + E♭, Cø7 = C bass
// + E♭m, C6 = C bass + Am).

import { mod } from './theory.js';

const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
/** The 20 columns, left to right: [letter 0–6 (C–B), accidental]. */
export const COLUMNS = [[6, -2], [3, -1], [0, -1], [4, -1], [1, -1], [5, -1], [2, -1], [6, -1], [3, 0], [0, 0], [4, 0], [1, 0], [5, 0], [2, 0], [6, 0], [3, 1], [0, 1], [4, 1], [1, 1], [5, 1]]
  .map(([letter, acc], i) => ({ i, letter, acc, pc: mod(LETTER_PC[letter] + acc, 12) }));
export const C_COLUMN = 9;
/** Columns marked on the instrument: C (dimple), A♭ and E (four away). */
export const MARKED = [5, 9, 13];

export const ROWS = [
  { id: 'cb', name: 'Counterbass', short: 'CB', iv: [4] },
  { id: 'b', name: 'Bass', short: 'B', iv: [0] },
  { id: 'M', name: 'Major', short: 'M', iv: [0, 4, 7] },
  { id: 'm', name: 'Minor', short: 'm', iv: [0, 3, 7] },
  { id: '7', name: '7th', short: '7', iv: [0, 4, 10] },
  { id: 'd', name: 'Diminished', short: 'd', iv: [0, 3, 9] },
];
export const rowById = (id) => ROWS.find((r) => r.id === id);

/** Pitch classes a button sounds. */
export const buttonPcs = (row, col) => rowById(row).iv.map((x) => mod(COLUMNS[col].pc + x, 12));

/** The column for a pitch class: the one spelled that way if there is one,
 *  else the one nearest C. */
export function columnOf(pc, spelled = null) {
  const hits = COLUMNS.filter((c) => c.pc === mod(pc, 12));
  if (spelled) {
    const exact = hits.find((c) => c.letter === spelled.letter && c.acc === spelled.acc);
    if (exact) return exact.i;
  }
  return hits.sort((a, b) => Math.abs(a.i - C_COLUMN) - Math.abs(b.i - C_COLUMN))[0].i;
}

// Chord shapes by intervals above the root → [chord row, semitones from the
// root to that button's column] (null = bass button only).
const RECIPES = [
  [[0, 4, 7], 'M', 0],
  [[0, 3, 7], 'm', 0],
  [[0, 4, 7, 10], '7', 0],
  [[0, 4, 10], '7', 0],
  [[0, 3, 6, 9], 'd', 0],
  [[0, 3, 6], 'd', 0],
  [[0, 4, 7, 11], 'm', 4],
  [[0, 3, 7, 10], 'M', 3],
  [[0, 3, 6, 10], 'm', 3],
  [[0, 4, 7, 9], 'm', 9],
];
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Buttons for a chord: { bass: col, chord: { row, col } | null, rest: [pc]
 *  (notes the buttons don't give: for the right hand), fingers }.
 *  `tones` = [{ pc, letter?, acc? }], root first. Bass finger 4 (3 on the
 *  counterbass), chord finger 3. */
export function stradella(tones) {
  const root = tones[0];
  const ivs = [...new Set(tones.map((t) => mod(t.pc - root.pc, 12)))].sort((a, b) => a - b);
  const bass = columnOf(root.pc, root);
  let chord = null;
  const exact = RECIPES.find(([iv]) => same(iv, ivs));
  // Extended chords (9 11 13): the chord button of their 7th or triad.
  const core = exact ?? RECIPES.filter(([iv]) => iv.length >= 3 && iv.every((x) => ivs.includes(x))).sort((a, b) => b[0].length - a[0].length)[0];
  if (core) {
    const [, row, up] = core;
    const pc = mod(root.pc + up, 12);
    const spelled = tones.find((t) => t.pc === pc);
    // The chord button nearest the bass button.
    const cols = COLUMNS.filter((c) => c.pc === pc).map((c) => c.i);
    const pref = spelled && cols.find((i) => COLUMNS[i].letter === spelled.letter && COLUMNS[i].acc === spelled.acc);
    chord = { row, col: pref ?? cols.sort((a, b) => Math.abs(a - bass) - Math.abs(b - bass))[0] };
  }
  // The 5th is optional once a chord button sounds (the 7th and dim buttons
  // leave out their 5th, perfect or diminished).
  const fifth = chord ? [mod(root.pc + 7, 12), ...(chord.row === 'd' ? [mod(root.pc + 6, 12)] : [])] : [];
  const got = new Set([root.pc, ...(chord ? buttonPcs(chord.row, chord.col) : []), ...fifth]);
  const rest = [...new Set(tones.map((t) => t.pc))].filter((pc) => !got.has(pc));
  return { bass, chord, rest };
}

/** Reed octaves (sounding MIDI): bass notes E2–D♯3, chord notes F♯3–F4. */
export const BASS_LO = 40, CHORD_LO = 54;
export const bassMidi = (pc) => BASS_LO + mod(pc - BASS_LO, 12);
export const chordMidis = (row, col) => buttonPcs(row, col).map((pc) => CHORD_LO + mod(pc - CHORD_LO, 12)).sort((a, b) => a - b);

/** Right hand: a full-size 41-key piano keyboard, F3–A6; GM 21 (accordion). */
export const ACCORDION = { id: 'accordion', name: 'Accordion', lo: 53, hi: 93, gm: 21 };
