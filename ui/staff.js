// Staff notation for the sax view: clefs, key signatures, accidentals and
// pixel layout of note heads (no rhythm: whole-note heads only). Pure
// functions only (no DOM) so Node can test it; app.js draws the SVG.

import { mod, accidentalFor } from './theory.js';

const MAJOR = [0, 2, 4, 5, 7, 9, 11];

/** Diatonic step of a spelled note: 7 per octave, C = 0. */
export const stepOf = (letter, octave) => octave * 7 + letter;

/** bottom: step of the bottom line. Sharp/flat positions are staff
 *  positions (0 = bottom line, 1 = first space …) in signature order. */
export const CLEFS = {
  treble: { id: 'treble', glyph: '𝄞', bottom: stepOf(2, 4), sharps: [8, 5, 9, 6, 3, 7, 4], flats: [4, 7, 3, 6, 2, 5, 1] },
  bass: { id: 'bass', glyph: '𝄢', bottom: stepOf(4, 2), sharps: [6, 3, 7, 4, 1, 5, 2], flats: [2, 5, 1, 4, 0, 3, -1] },
  // Alto (viola) clef: middle line = middle C, bottom line F3.
  alto: { id: 'alto', glyph: '𝄡', bottom: stepOf(3, 3), sharps: [7, 4, 8, 5, 2, 6, 3], flats: [3, 6, 2, 5, 1, 4, 0] },
};

const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6]; // F C G D A E B
const FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3]; // B E A D G C F

/** Accidental each letter carries in a signature of `count` sharps (+) or flats (-). */
export function signatureMap(count) {
  const map = Array(7).fill(0);
  const order = count > 0 ? SHARP_ORDER : FLAT_ORDER;
  for (let i = 0; i < Math.abs(count); i++) map[order[i]] = Math.sign(count);
  return map;
}

/** Sharps (+) or flats (-) in the major key on this spelled tonic; 0 if it
 *  would need double accidentals or more than 7. */
export function majorSignature(letter, pc) {
  const accs = MAJOR.map((s, d) => accidentalFor(mod(letter + d, 7), mod(pc + s, 12)));
  const sum = accs.reduce((a, b) => a + b, 0);
  return accs.every((a) => Math.abs(a) <= 1 && Math.sign(a) * Math.sign(sum) >= 0) ? sum : 0;
}

// Degree of the parent major scale each church mode starts on.
const PARENT = { ionian: 0, dorian: 1, phrygian: 2, lydian: 3, mixolydian: 4, aeolian: 5, locrian: 6, harmonic: 5, melodic: 5 };

/** Key signature for a tonic (spelled) in a mode: church modes take their
 *  parent major's signature (D Dorian: none); harmonic and melodic minor the
 *  natural minor's; Phrygian dominant its harmonic-minor parent's (E: A minor). */
export function keySignature(tonic, modeId) {
  if (modeId === 'phrygdom') return majorSignature(mod(tonic.letter + 5, 7), mod(tonic.pc + 8, 12));
  const d = PARENT[modeId] ?? 0;
  return majorSignature(mod(tonic.letter - d, 7), mod(tonic.pc - MAJOR[d], 12));
}

export const ACC_GLYPH = { '-2': '𝄫', '-1': '♭', 0: '♮', 1: '♯', 2: '𝄪' };

/** Which notes need a printed accidental: against the signature, carried to
 *  the end of the bar per letter and octave. Returns glyphs (or null). */
export function accidentals(bars, sig) {
  const base = signatureMap(sig);
  return bars.map((notes) => {
    const now = new Map();
    return notes.map((n) => {
      const k = stepOf(n.letter, n.octave);
      const cur = now.has(k) ? now.get(k) : base[n.letter];
      now.set(k, n.acc);
      return n.acc === cur ? null : ACC_GLYPH[n.acc];
    });
  });
}

// ---------------------------------------------------------------- layout

export const STAFF = { gap: 10, clefW: 38, sigW: 9, noteW: 38, accW: 11, barPad: 16, minBar: 74 };

/** Pixel geometry for one staff. bars: [{ label?, notes: [{letter, acc,
 *  octave, …}] }]; note fields are passed through. Returns lines, clef,
 *  signature glyphs, notes with x/y/ledgers/accidental, barlines, size. */
export function layoutStaff({ clef: clefId = 'treble', sig = 0, bars, labels = 0, noteW = STAFF.noteW, span = [0, 8], minWidth = 0 }) {
  const clef = CLEFS[clefId], half = STAFF.gap / 2;
  const pos = (n) => stepOf(n.letter, n.octave) - clef.bottom;
  const all = bars.flatMap((b) => b.notes.map(pos));
  // `span` reserves room for that range of positions even when no note
  // uses it, so the staff keeps its height as the notes change.
  const hi = Math.max(8, span[1], ...all), lo = Math.min(0, span[0], ...all);
  const top = 26 + (hi - 8) * half + 6; // room for chord symbols and high ledger lines
  const yOf = (p) => top + (8 - p) * half;
  const bottom = yOf(lo) + 8;

  const sigPos = sig > 0 ? clef.sharps : clef.flats;
  const sigGlyphs = Array.from({ length: Math.abs(sig) }, (_, i) => ({
    x: 8 + STAFF.clefW + i * STAFF.sigW, y: yOf(sigPos[i]), glyph: sig > 0 ? '♯' : '♭',
  }));
  const accs = accidentals(bars.map((b) => b.notes), sig);

  let x = 8 + STAFF.clefW + Math.abs(sig) * STAFF.sigW + 8;
  const notes = [], barlines = [], barBoxes = [];
  bars.forEach((b, bi) => {
    const x0 = x;
    x += STAFF.barPad;
    // Columns: a note with `stack: true` sounds with the one before it (a
    // chord, given low to high). A second within a chord puts the upper head
    // to the right; accidentals in one column step further left.
    const cols = [];
    b.notes.forEach((n, ni) => (n.stack && cols.length ? cols.at(-1).push(ni) : cols.push([ni])));
    for (const col of cols) {
      const colAccs = col.map((ni) => accs[bi][ni]);
      if (colAccs.some(Boolean)) x += STAFF.accW * Math.min(2, colAccs.filter(Boolean).length);
      const cx = x + 7;
      let prevP = null, prevShift = false, accN = 0, shifted = false;
      col.forEach((ni) => {
        const n = b.notes[ni], acc = accs[bi][ni], p = pos(n);
        const shift = prevP !== null && p - prevP === 1 && !prevShift;
        shifted ||= shift;
        const ledgers = [];
        for (let l = -2; l >= p; l -= 2) ledgers.push(yOf(l));
        for (let l = 10; l <= p; l += 2) ledgers.push(yOf(l));
        const nx = cx + (shift ? 13 : 0);
        notes.push({ ...n, bar: bi, x: nx, col: cx, y: yOf(p), p, acc, accX: cx - 16 - (acc ? accN++ % 2 : 0) * STAFF.accW, ledgers });
        prevP = p;
        prevShift = shift;
      });
      x += noteW + (shifted ? 13 : 0);
    }
    x = Math.max(x, x0 + STAFF.minBar);
    if (bi === bars.length - 1) x = Math.max(x, minWidth - 4); // last bar fills `minWidth`
    barBoxes.push({ x: x0, w: x - x0, label: b.label ?? null });
    barlines.push(x);
  });
  const width = x + 4;
  const textY = bottom + 10;
  return {
    clef, half, top, lines: [8, 6, 4, 2, 0].map(yOf) /* top line first */, yOf, sigGlyphs, notes, barlines, barBoxes,
    width, textY, height: textY + labels * 14 + 4,
  };
}

// ---------------------------------------------------------------- grand staff

/** Piano grand staff: treble (right hand) over bass (left hand), columns
 *  shared so both hands line up. bars: [{ label?, cols: [{ rh: [notes],
 *  lh: [notes] }] }], notes low to high (spelled: letter, acc, octave; other
 *  fields are passed through). Returns both staves' geometry, the notes
 *  (with `staff`: 't' | 'b', x, y, ledgers, acc), barlines and bar boxes. */
export function layoutGrand({ sig = 0, bars, noteW = STAFF.noteW, spanT = [-3, 11], spanB = [-3, 10], minWidth = 0, textRoom = 0 }) {
  const half = STAFF.gap / 2;
  const T = CLEFS.treble, B = CLEFS.bass;
  const posT = (n) => stepOf(n.letter, n.octave) - T.bottom;
  const posB = (n) => stepOf(n.letter, n.octave) - B.bottom;
  const allT = bars.flatMap((b) => b.cols.flatMap((c) => c.rh.map(posT)));
  const allB = bars.flatMap((b) => b.cols.flatMap((c) => c.lh.map(posB)));
  const hiT = Math.max(8, spanT[1], ...allT), loT = Math.min(0, spanT[0], ...allT);
  const hiB = Math.max(8, spanB[1], ...allB), loB = Math.min(0, spanB[0], ...allB);
  const topT = 26 + textRoom + (hiT - 8) * half + 6;
  const yT = (p) => topT + (8 - p) * half;
  const topB = yT(loT) + 12 + (hiB - 8) * half;
  const yB = (p) => topB + (8 - p) * half;
  const bottom = yB(loB) + 8 + textRoom;

  const glyphs = (clef, yOf) => Array.from({ length: Math.abs(sig) }, (_, i) => ({
    x: 14 + STAFF.clefW + i * STAFF.sigW, y: yOf((sig > 0 ? clef.sharps : clef.flats)[i]), glyph: sig > 0 ? '♯' : '♭',
  }));
  const sigGlyphs = [...glyphs(T, yT), ...glyphs(B, yB)];
  const flat = (hand) => bars.map((b) => b.cols.flatMap((c) => c[hand]));
  const accT = accidentals(flat('rh'), sig), accB = accidentals(flat('lh'), sig);

  let x = 14 + STAFF.clefW + Math.abs(sig) * STAFF.sigW + 8;
  const notes = [], barlines = [], barBoxes = [];
  bars.forEach((b, bi) => {
    const x0 = x;
    x += STAFF.barPad;
    let iT = 0, iB = 0;
    b.cols.forEach((col, ci) => {
      const aT = col.rh.map((_, k) => accT[bi][iT + k]), aB = col.lh.map((_, k) => accB[bi][iB + k]);
      const nAcc = Math.max(aT.filter(Boolean).length, aB.filter(Boolean).length);
      if (nAcc) x += STAFF.accW * Math.min(2, nAcc);
      const cx = x + 7;
      let shifted = false;
      const place = (list, accs, pos, yOf, staff) => {
        let prevP = null, prevShift = false, accN = 0;
        list.forEach((n, k) => {
          const p = pos(n), acc = accs[k];
          const shift = prevP !== null && p - prevP === 1 && !prevShift;
          shifted ||= shift;
          const ledgers = [];
          for (let l = -2; l >= p; l -= 2) ledgers.push(yOf(l));
          for (let l = 10; l <= p; l += 2) ledgers.push(yOf(l));
          notes.push({ ...n, staff, bar: bi, colIndex: ci, x: cx + (shift ? 13 : 0), col: cx, y: yOf(p), p, acc,
            accX: cx - 16 - (acc ? accN++ % 2 : 0) * STAFF.accW, ledgers });
          prevP = p;
          prevShift = shift;
        });
      };
      place(col.rh, aT, posT, yT, 't');
      place(col.lh, aB, posB, yB, 'b');
      iT += col.rh.length;
      iB += col.lh.length;
      x += noteW + (shifted ? 13 : 0);
    });
    x = Math.max(x, x0 + STAFF.minBar);
    if (bi === bars.length - 1) x = Math.max(x, minWidth - 4);
    barBoxes.push({ x: x0, w: x - x0, label: b.label ?? null });
    barlines.push(x);
  });
  return {
    half, treble: { clef: T, lines: [8, 6, 4, 2, 0].map(yT), yOf: yT }, bass: { clef: B, lines: [8, 6, 4, 2, 0].map(yB), yOf: yB },
    sigGlyphs, notes, barlines, barBoxes, width: x + 4, height: bottom + 4,
  };
}
