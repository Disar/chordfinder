// Guitar chord voicings — pure. A small search over the fretboard instead of
// a shape table, so every chord the app can build gets a diagram in any key.

import { mod, modeById, spellKey, noteName } from './theory.js';
import { spelledScale, chordLayer, octaveOf } from './horn.js';

/** Standard tuning, low E to high E, as MIDI numbers. */
export const TUNING = [40, 45, 50, 55, 59, 64];
const SPAN = 4;      // frets a hand covers (window start .. start + 3)
const TOP = 12;      // highest window start

// The standard open-position shapes from beginner chord charts, used first
// when one exists for the chord (by root pitch class and quality). Everything
// else comes from the search below, which only makes movable shapes: an open
// string search finds valid but unidiomatic voicings (B as x21402).
const OPEN = {
  maj: { 0: 'x32010', 2: 'xx0232', 4: '022100', 7: '320003', 9: 'x02220' },
  min: { 2: 'xx0231', 4: '022000', 9: 'x02210' },
  dom7: { 0: 'x32310', 2: 'xx0212', 4: '020100', 7: '320001', 9: 'x02020', 11: 'x21202' },
  maj7: { 0: 'x32000', 2: 'xx0222', 4: '021100', 5: 'xx3210', 7: '320002', 9: 'x02120' },
  min7: { 2: 'xx0211', 4: '020000', 9: 'x02010' },
  sus2: { 2: 'xx0230', 9: 'x02200' },
  sus4: { 2: 'xx0233', 4: '022200', 9: 'x02230' },
  '7sus4': { 2: 'xx0213', 4: '020200', 9: 'x02030' },
  add9: { 0: 'x32030' },
  maj6: { 0: 'x32210', 2: 'xx0202', 4: '022120', 7: '320000', 9: 'x02222' },
  min6: { 2: 'xx0201', 4: '022020', 9: 'x02212' },
  power: { 2: 'xx023x', 4: '022xxx', 9: 'x022xx' },
};
export const OPEN_SHAPES = OPEN;
const parseShape = (t) => [...t].map((c) => (c === 'x' ? -1 : +c));

// Ukulele (G C E A, re-entrant high G): the shapes of the standard chord
// chart, strings in order G C E A. Every note checked against the chord;
// other chords come from `ukeVoicings`.
const UKE = {
  maj: { 0: '0003', 1: '1114', 2: '2220', 3: '0331', 4: '4442', 5: '2010', 6: '3121', 7: '0232', 8: '5343', 9: '2100', 10: '3211', 11: '4322' },
  min: { 0: '0333', 1: '1104', 2: '2210', 3: '3321', 4: '0432', 5: '1013', 6: '2120', 7: '0231', 8: '4342', 9: '2000', 10: '3111', 11: '4222' },
  dom7: { 0: '0001', 1: '1112', 2: '2223', 3: '3334', 4: '1202', 5: '2313', 6: '3424', 7: '0212', 8: '1323', 9: '0100', 10: '1211', 11: '2322' },
  min7: { 0: '3333', 1: '1102', 2: '2213', 3: '3324', 4: '0202', 5: '1313', 6: '2424', 7: '0211', 8: '1322', 9: '0000', 10: '1111', 11: '2222' },
  maj7: { 0: '0002', 1: '1113', 2: '2224', 3: '3335', 4: '1302', 5: '2413', 6: '3524', 7: '0222', 8: '1333', 9: '1100', 10: '3210', 11: '4321' },
  sus2: { 0: '0233', 2: '2200', 5: '0013', 7: '0230' },
  sus4: { 0: '0013', 2: '0230', 7: '0233', 9: '2200' },
  maj6: { 0: '0000', 5: '2213', 7: '0202' },
  power: { 0: '0033', 9: '2400' },
};
export const UKE_SHAPES = UKE;

// Mandolin (G D A E, tuned in fifths like a violin): the common open
// chords of mandolin chord charts, strings G D A E. Other chords come from
// the four-string search (frets up to 4 apart: a mandolin's frets are short).
const MANDO = {
  maj: { 0: '0230', 2: '2002', 4: '1224', 7: '0023', 9: '2245' },
  min: { 2: '2001', 4: '0220', 9: '2235' },
  dom7: { 0: '3230', 2: '2032', 4: '1020', 7: '0021', 9: '2243' },
};
export const MANDO_SHAPES = MANDO;

// 5-string banjo in open G (g D G B D): shapes on the four long strings
// (D G B D) from the common chord chart; the short 5th string (high g)
// rings open when the chord has a G, else it is muted (`withDrone`).
const BANJO_CHART = {
  maj: { 7: '0000', 0: '2012', 2: '0234', 9: '2222', 4: '2102', 5: '3213' },
  min: { 9: '2212', 4: '2002', 2: '0233', 11: '4434' },
  dom7: { 7: '0003', 0: '2312', 2: '0214', 9: '2225', 4: '0102' },
};
export const BANJO_SHAPES = BANJO_CHART;

/** Chord pitch classes: { root, tones: [pc...], optional: Set of pcs that may be left out }.
 *  The 5th may be dropped from chords of four or more notes (not from a power chord). */
function chordPcs(chord) {
  const tones = [...new Set(chord.semis.map((s) => mod(chord.pc + s, 12)))];
  const optional = new Set();
  if (tones.length >= 4 && chord.semis.includes(7)) optional.add(mod(chord.pc + 7, 12));
  return { root: chord.pc, tones, optional };
}

/** Fingers needed, with a barre at the lowest fret when that saves fingers.
 *  Returns { fingers, barre: null | { fret, from, to } } or null if unplayable. */
function hand(frets) {
  const fretted = frets.map((f, s) => [f, s]).filter(([f]) => f > 0);
  if (!fretted.length) return { fingers: 0, barre: null };
  const low = Math.min(...fretted.map(([f]) => f));
  const atLow = fretted.filter(([f]) => f === low).map(([, s]) => s);
  if (fretted.length <= 4) return { fingers: fretted.length, barre: null };
  if (atLow.length > 1) {
    const from = atLow[0], to = atLow[atLow.length - 1];
    // A barre presses every string under it: none of them may be open or lower.
    const ok = frets.slice(from, to + 1).every((f) => f === -1 ? false : f >= low);
    const fingers = 1 + fretted.filter(([f]) => f > low).length;
    if (ok && fingers <= 4) return { fingers, barre: { fret: low, from, to } };
  }
  return null;
}

function score(v, omitted, gaps) {
  const sounding = v.frets.filter((f) => f >= 0).length;
  const fretted = v.frets.filter((f) => f > 0);
  const top = Math.max(...fretted), span = top - Math.min(...fretted);
  return top * 0.9 + v.fingers * 0.6 + (v.barre ? 0.8 : 0) + omitted * 1.5 - sounding * 1.2
    + (span >= 3 ? 2 : 0) + gaps * 1.2;
}

/** All playable movable voicings of a chord, best first: root in the bass,
 *  only chord tones, at most one muted string inside, at most four fingers. */
export function voicings(chord, instId = 'guitar') {
  if (instId === 'ukulele') return ukeVoicings(chord);
  if (instId === 'ukulele-low') return ukeVoicings(chord, UKE_LOW);
  if (instId === 'mandolin') return ukeVoicings(chord, MANDOLIN, SPAN + 1);
  if (instId === 'banjo') return ukeVoicings(chord, BANJO_LONG, SPAN + 1).map((v) => withDrone(v, chord));
  const strings = SIX[instId] ?? TUNING, n = strings.length;
  const { root, tones, optional } = chordPcs(chord);
  const maxStrings = chord.quality === 'power' ? 3 : 6;
  const minStrings = Math.min(3, tones.length);
  const seen = new Set(), out = [];
  for (let start = 1; start <= TOP; start++) {
    // Options per string: muted, open, or a chord tone inside the window.
    const opts = strings.map((open) => {
      const o = [-1];
      for (let f = start; f < start + SPAN; f++) if (tones.includes(mod(open + f, 12))) o.push(f);
      return o;
    });
    const frets = [];
    const walk = (s) => {
      if (s === n) return consider([...frets]);
      for (const f of opts[s]) { frets.push(f); walk(s + 1); frets.pop(); }
    };
    walk(0);
  }
  function consider(frets) {
    const on = frets.map((f, s) => (f >= 0 ? s : -1)).filter((s) => s >= 0);
    if (on.length < minStrings || on.length > maxStrings) return;
    if (on[0] > n - 4) return; // bass on the E, A or D string (7-string: B, E or A)
    // One muted string is allowed only right above the bass (shell shapes
    // like 3x343x, damped by the bass finger); the rest must be next to each other.
    const gaps = on[on.length - 1] - on[0] + 1 - on.length;
    if (gaps > 1 || (gaps && on[1] !== on[0] + 2)) return;
    const pcs = on.map((s) => mod(strings[s] + frets[s], 12));
    if (pcs[0] !== root) return;
    const missing = tones.filter((t) => !pcs.includes(t));
    if (missing.some((t) => !optional.has(t))) return;
    const key = frets.join(',');
    if (seen.has(key)) return;
    const h = hand(frets);
    if (!h) return;
    const fretted = frets.filter((f) => f > 0);
    if (fretted.length && Math.max(...fretted) - Math.min(...fretted) >= SPAN) return;
    seen.add(key);
    const v = { frets, fingers: h.fingers, barre: h.barre, strings, written: WRITTEN };
    v.score = score(v, missing.length, gaps);
    out.push(v);
  }
  return out.sort((a, b) => a.score - b.score);
}

/** Ukulele voicings, best first: every string sounds (fretted, no open
 *  strings: the chart shapes cover those), only chord tones, every tone but
 *  the 5th of a four-note chord; with five tones the root may go too (as
 *  ukulele 9th chords do). No bass rule: the high G string is re-entrant. */
function ukeVoicings(chord, strings = UKULELE, span = SPAN) {
  const { root, tones, optional } = chordPcs(chord);
  if (tones.length - optional.size > 4) optional.add(root);
  const seen = new Set(), out = [];
  for (let start = 1; start <= TOP; start++) {
    const opts = strings.map((open) => {
      const o = [];
      for (let f = start; f < start + span; f++) if (tones.includes(mod(open + f, 12))) o.push(f);
      return o;
    });
    const frets = [];
    const walk = (s) => {
      if (s === strings.length) return consider([...frets]);
      for (const f of opts[s]) { frets.push(f); walk(s + 1); frets.pop(); }
    };
    walk(0);
  }
  function consider(frets) {
    const pcs = frets.map((f, s) => mod(strings[s] + f, 12));
    const missing = tones.filter((t) => !pcs.includes(t));
    if (missing.some((t) => !optional.has(t))) return;
    const key = frets.join(',');
    if (seen.has(key)) return;
    if (Math.max(...frets) - Math.min(...frets) >= span) return;
    seen.add(key);
    const v = { frets, ...ukeHand(frets), strings, written: 0 };
    v.score = score(v, missing.length, 0) + (missing.includes(root) ? 1.5 : 0);
    out.push(v);
  }
  return out.sort((a, b) => a.score - b.score);
}

/** Ukulele hand: four fretted strings at the same fret are one barre. */
function ukeHand(frets) {
  const fretted = frets.filter((f) => f > 0);
  const low = fretted.length ? Math.min(...fretted) : 0;
  const atLow = frets.filter((f) => f === low).length;
  if (fretted.length === 4 && atLow >= 2) {
    const first = frets.indexOf(low), last = frets.lastIndexOf(low);
    // A barre at the lowest fret from the first to the last string on it.
    if (frets.slice(first, last + 1).every((f) => f >= low)) {
      return { fingers: 1 + fretted.filter((f) => f > low).length, barre: { fret: low, from: first, to: last } };
    }
  }
  return { fingers: fretted.length, barre: null };
}

/** A 4-string banjo shape with the 5th string added: open if G is a chord tone, else muted. */
function withDrone(v, chord) {
  const g = chordPcs(chord).tones.includes(7);
  return { ...v, frets: [g ? 0 : -1, ...v.frets], strings: BANJO, written: 0, drone: true,
    barre: v.barre && { ...v.barre, from: v.barre.from + 1, to: v.barre.to + 1 } };
}

const cache = new Map();
/** The easiest voicing for a chord on an instrument ('guitar' or
 *  'ukulele'), or null if none fits the rules. Each voicing carries its
 *  `strings` (open MIDI notes) and `written` offset for staff and sound. */
export function voicing(chord, instId = 'guitar') {
  const four = { ukulele: [UKE, UKULELE], 'ukulele-low': [UKE, UKE_LOW], mandolin: [MANDO, MANDOLIN] }[instId];
  const k = `${instId}:${chord.pc}:${chord.semis.join('.')}:${chord.quality}`;
  if (!cache.has(k) && instId === 'banjo') {
    const shape = BANJO_CHART[chord.quality]?.[chord.pc];
    let found = null;
    if (shape) {
      const frets = parseShape(shape);
      found = withDrone({ frets, ...ukeHand(frets), open: true }, chord);
      found.score = score(found, 0, 0);
    }
    cache.set(k, found ?? voicings(chord, 'banjo')[0] ?? null);
  }
  if (!cache.has(k)) {
    // Baritone (B E A D F♯ B) plays the guitar's shapes a 4th lower; the
    // 7-string plays them on its top six strings, low B muted.
    const six = SIX[instId] ?? TUNING;
    const chartPc = instId === 'baritone' ? mod(chord.pc + 5, 12) : chord.pc;
    const shape = (four ? four[0] : OPEN)[chord.quality]?.[chartPc];
    const frets = shape && parseShape(instId === 'seven' ? `x${shape}` : shape);
    const open = frets && (four
      ? { frets, ...ukeHand(frets), strings: four[1], written: 0, open: true }
      : { frets, ...hand(frets), strings: six, written: WRITTEN, open: true });
    if (open) open.score = score(open, 0, 0);
    const found = open || (voicings(chord, instId)[0] ?? null);
    if (found && !found.strings) Object.assign(found, { strings: TUNING, written: WRITTEN });
    cache.set(k, found);
  }
  return cache.get(k);
}

/** Compact form, e.g. "x32010"; frets above 9 in parentheses. */
export const shapeText = (v) => v.frets.map((f) => (f < 0 ? 'x' : f > 9 ? `(${f})` : f)).join('');

/** First fret shown in a 4-fret diagram: 1 (nut) when everything fits there. */
export function baseFret(v) {
  const top = Math.max(0, ...v.frets);
  if (top <= 4) return 1;
  return Math.min(...v.frets.filter((f) => f > 0));
}

/** Sounding MIDI notes in string order (low string first; on ukulele G C E
 *  A, the order a strum hits them). */
export const voicingMidi = (v) => v.frets.flatMap((f, s) => (f >= 0 ? [(v.strings ?? TUNING)[s] + f] : []));

// ---------------------------------------------------------------- fretboard

/** Fretted instruments for the guitar view. Strings low to high as sounding
 *  MIDI numbers (guitar and bass are written an octave higher than they sound). */
/** `chords`: strummed chord shapes (else a bass line); `written`: semitones
 *  the staff sits above the sound; `reentrant`: strings not in pitch order. */
const UKULELE = [67, 60, 64, 69];
/** Low-G tuning: the G string an octave down (G3), strings in pitch order;
 *  same chord shapes, deeper sound. */
const UKE_LOW = [55, 60, 64, 69];
const MANDOLIN = [55, 62, 69, 76];
const BANJO_LONG = [50, 55, 59, 62];
const BANJO = [67, ...BANJO_LONG];
const BASS5 = [23, 28, 33, 38, 43];
const SEVEN = [35, ...TUNING];
const BARITONE = [35, 40, 45, 50, 54, 59];
/** Six-string-style tunings the chord search runs on (all strings, low to high). */
const SIX = { guitar: TUNING, seven: SEVEN, baritone: BARITONE };

/** Sounding MIDI of a string at a fret, null where there is no fret: the
 *  banjo's short 5th string (`inst.short` = 5) starts at the 5th fret, so
 *  it has only its open note and frets above 5 (numbered as on the neck). */
export function stringMidi(inst, string, fret) {
  if (!inst.short || string !== 0) return inst.strings[string] + fret;
  if (fret === 0) return inst.strings[0];
  return fret > inst.short ? inst.strings[0] + fret - inst.short : null;
}
export const FRETTED = [
  { id: 'guitar', name: 'Guitar', strings: [40, 45, 50, 55, 59, 64], tuning: 'E A D G B E', chords: true, written: 12 },
  { id: 'bass', name: 'Bass', strings: [28, 33, 38, 43], tuning: 'E A D G', written: 12 },
  // Re-entrant: the G string is the high G above middle C; written at pitch.
  { id: 'ukulele', name: 'Ukulele', strings: UKULELE, tuning: 'G C E A (high G)', chords: true, written: 0, reentrant: true, box: 3 },
  { id: 'ukulele-low', name: 'Ukulele (low G)', strings: UKE_LOW, tuning: 'G C E A (low G)', chords: true, written: 0, box: 4 },
  // Tuned in fifths: positions are boxes too (one finger per fret plus the
  // pinky stretch), 7 frets so each string reaches the next one's open note.
  { id: 'mandolin', name: 'Mandolin', strings: MANDOLIN, tuning: 'G D A E', chords: true, written: 0, box: 6 },
  // 5-string banjo, open G: the short 5th string (high g) is listed first, as on the neck.
  { id: 'banjo', name: 'Banjo', strings: BANJO, tuning: 'g D G B D (open G)', chords: true, written: 0, reentrant: true, box: 4, short: 5 },
  { id: 'bass5', name: '5-string bass', strings: BASS5, tuning: 'B E A D G', written: 12 },
  { id: 'seven', name: '7-string guitar', strings: SEVEN, tuning: 'B E A D G B E', chords: true, written: 12 },
  // B standard: the guitar a 4th lower (same shapes, other names).
  { id: 'baritone', name: 'Baritone guitar', strings: BARITONE, tuning: 'B E A D F♯ B', chords: true, written: 12 },
  // Bowed strings: fretless (`fretless`; `tapes` = beginners' finger tapes
  // in 1st position), no chord shapes. Positions are boxes (`box` + 1 frets)
  // fingered per `fingers`: violin/viola one finger per scale note on each
  // string, 1st to 4th finger a perfect 4th (`box` 5); cello one finger
  // per half step (1st to 4th finger = a minor 3rd); double bass 1-2-4 over a
  // whole step (Simandl).
  { id: 'violin', name: 'Violin', strings: [55, 62, 69, 76], tuning: 'G D A E', written: 0, clef: 'treble', fretless: true, box: 5, fingers: 'scale', tapes: [2, 4, 5, 7] },
  { id: 'viola', name: 'Viola', strings: [48, 55, 62, 69], tuning: 'C G D A', written: 0, clef: 'alto', fretless: true, box: 5, fingers: 'scale', tapes: [2, 4, 5, 7] },
  { id: 'cello', name: 'Cello', strings: [36, 43, 50, 57], tuning: 'C G D A', written: 0, clef: 'bass', fretless: true, box: 3, fingers: 'chromatic', tapes: [2, 3, 4, 5] },
  { id: 'dbass', name: 'Double bass', strings: [28, 33, 38, 43], tuning: 'E A D G', written: 12, clef: 'bass', fretless: true, box: 2, fingers: 'simandl', tapes: [2, 3, 4] },
];

/** Finger number (0 = open string) for a spot inside a position on a bowed
 *  string instrument; null outside the position or on a fretted instrument.
 *  `pos` from `scalePositions`; `cells` = that position's cells. */
export function fingerNumber(inst, pos, cell) {
  if (!inst.fretless || !pos) return null;
  if (cell.fret === 0) return 0;
  if (cell.fret < pos.lo || cell.fret > pos.hi) return null;
  const base = Math.max(pos.lo, 1);
  if (inst.fingers === 'chromatic') return cell.fret - base + 1 <= 4 ? cell.fret - base + 1 : null;
  if (inst.fingers === 'simandl') return [1, 2, 4][cell.fret - base] ?? null;
  // One finger per scale note: count the position's fretted notes on this string.
  const frets = pos.cells.filter((c) => c.string === cell.string && c.fret > 0).map((c) => c.fret).sort((a, b) => a - b);
  const i = frets.indexOf(cell.fret);
  return i >= 0 && i < 4 ? i + 1 : null;
}
export const frettedById = (id) => FRETTED.find((i) => i.id === id) ?? FRETTED[0];
export const FRETS = 17;
/** Inlay dots; 12 is the octave and gets two. */
export const INLAYS = [3, 5, 7, 9, 12, 15, 17];

/** The scale on the neck: one cell per string and fret (0 = open), with the
 *  scale note it is (spelled) or null. With a chord (from theory.js, in this
 *  key): its chord-scale (see horn.js `chordLayer`), chord tones marked with
 *  their function (R 3 5 7 …) and the chord root as tonic. */
export function fretboardView({ instrumentId, rootPc, modeId, scaleId = 'mode', chord = null }) {
  const inst = frettedById(instrumentId), mode = modeById(modeId);
  const key = spellKey(rootPc, mode);
  const keyTonic = { letter: key.letter, acc: key.acc, pc: key.pc };
  let sc, layer = null;
  if (chord) {
    layer = chordLayer(chord, key, key);
    const notes = layer.scale.map((n) => ({ ...n, name: noteName(n.letter, n.acc), semis: mod(n.pc - layer.root.pc, 12) }));
    sc = { scale: null, tonic: layer.root, notes, minor: mode.tonic !== 'I' };
  } else sc = spelledScale(rootPc, mode, scaleId);
  const strings = inst.strings.map((open, string) => ({
    open,
    cells: Array.from({ length: FRETS + 1 }, (_, fret) => {
      const midi = stringMidi(inst, string, fret);
      if (midi === null) return { string, fret, midi, index: -1, note: null, tone: null, tonic: false, blue: false };
      const pc = mod(midi, 12);
      const index = sc.notes.findIndex((n) => n.pc === pc);
      const note = index >= 0 ? sc.notes[index] : null;
      const tone = layer?.tones.find((t) => t.pc === pc) ?? null;
      return { string, fret, midi, index, note, tone, tonic: index === 0, blue: !!note?.blue };
    }),
  }));
  return { inst, mode, key, keyTonic, layer, scale: sc.scale, tonic: sc.tonic, notes: sc.notes, minor: sc.minor, strings };
}

/** Play scale: up from the lowest tonic on the instrument, two octaves when
 *  they fit on the neck (else one), and back down. Sounding MIDI numbers. */
export function scaleRun(view) {
  const { strings } = view.inst, low = Math.min(...strings);
  const start = low + mod(view.tonic.pc - low, 12);
  const top = Math.max(...strings.map((_, s) => stringMidi(view.inst, s, FRETS)));
  const octaves = start + 24 <= top ? 2 : 1;
  const up = [];
  for (let o = 0; o < octaves; o++) for (const n of view.notes) up.push(start + 12 * o + n.semis);
  up.push(start + 12 * octaves);
  return [...up, ...up.slice(0, -1).reverse()];
}

// ---------------------------------------------------------------- alternates

/** Where a shape sits: 0 with open strings, else its lowest fret. */
/** Frets the hand plays (the banjo's open 5th-string drone left out). */
const handFrets = (v) => (v.drone ? v.frets.slice(1) : v.frets);
const position = (v) => {
  const f = handFrets(v);
  return f.includes(0) ? 0 : Math.min(...f.filter((x) => x > 0));
};
/** Average fret of the sounding strings: how far up the neck the hand is. */
const centre = (v) => {
  const on = handFrets(v).filter((f) => f >= 0);
  return on.reduce((a, b) => a + b, 0) / on.length;
};

const altCache = new Map();
/** Up to six shapes for a chord at different places on the neck, low to
 *  high; `best` is the index of the easiest one (`voicing`). */
export function alternates(chord, instId = 'guitar') {
  const k = `${instId}:${chord.pc}:${chord.semis.join('.')}:${chord.quality}`;
  if (altCache.has(k)) return altCache.get(k);
  const best = voicing(chord, instId);
  const list = [];
  for (const v of [best, ...voicings(chord, instId)]) {
    if (!v || list.some((p) => Math.abs(position(p) - position(v)) < 2)) continue;
    list.push(v);
    if (list.length === 6) break;
  }
  list.sort((a, b) => position(a) - position(b));
  const out = { list, best: list.indexOf(best) };
  altCache.set(k, out);
  return out;
}

/** Voice-led choice for a progression: the first chord keeps its easiest
 *  shape; the rest are chosen together (dynamic programming) for the least
 *  hand movement, with ease as a small tie-breaker. Never moves more than
 *  the easiest shapes would. Returns { alts, picks }, picks[i] indexing
 *  alts[i].list. */
export function voiceLead(chords, instId = 'guitar') {
  const alts = chords.map((c) => alternates(c, instId));
  const easy = alts.map((a) => a.best);
  if (alts.length < 2) return { alts, picks: easy };
  // cost[j], from[i][j]: cheapest way to end chord i on shape j.
  let cost = alts[0].list.map((_, j) => (j === alts[0].best ? 0 : Infinity));
  const from = [null];
  for (let i = 1; i < alts.length; i++) {
    const back = [], next = alts[i].list.map((v, j) => {
      let bc = Infinity, bk = 0;
      alts[i - 1].list.forEach((u, k) => {
        const c = cost[k] + Math.abs(centre(v) - centre(u)) + 0.15 * v.score;
        if (c < bc) { bc = c; bk = k; }
      });
      back[j] = bk;
      return bc;
    });
    from.push(back);
    cost = next;
  }
  const picks = [cost.indexOf(Math.min(...cost))];
  for (let i = alts.length - 1; i > 0; i--) picks.unshift(from[i][picks[0]]);
  const shapes = (ps) => ps.map((p, i) => alts[i].list[p]);
  return { alts, picks: movement(shapes(picks)) <= movement(shapes(easy)) ? picks : easy };
}

/** Hand movement over a progression: summed jumps of the hand position. */
export const movement = (shapes) => shapes.slice(1).reduce((sum, v, i) => sum + Math.abs(centre(v) - centre(shapes[i])), 0);

// ---------------------------------------------------------------- positions

/** Fingering patterns ("positions") for the scale, one per scale note on the
 *  low string, up the neck: two notes per string for pentatonics (the five
 *  boxes), three per string for seven-note scales. Blues uses the minor
 *  pentatonic boxes with the ♭5 one fret above each 4th. Position 1 starts
 *  on the tonic. Each: { n, cells: [{ string, fret, midi, blue }], lo, hi,
 *  range: per-string [lo, hi] }. */
export function scalePositions({ instrumentId, rootPc, modeId, scaleId = 'mode' }) {
  const inst = frettedById(instrumentId), mode = modeById(modeId);
  const sc = spelledScale(rootPc, mode, scaleId);
  if (inst.box) return boxPositions(inst, sc);
  const blues = sc.scale.id === 'blues';
  const base = blues ? spelledScale(rootPc, mode, 'minpent') : sc;
  const pcs = base.notes.map((n) => n.pc);
  const per = pcs.length <= 5 ? 2 : 3;
  const fourth = mod(base.tonic.pc + 5, 12);
  const next = (m) => { do m++; while (!pcs.includes(mod(m, 12))); return m; };
  const low = inst.strings[0];
  return pcs.map((pc, d) => {
    const build = (start) => {
      const cells = [];
      let m = start;
      inst.strings.forEach((open, string) => {
        for (let j = 0; j < per; j++) {
          cells.push({ string, fret: m - open, midi: m, blue: false });
          if (blues && mod(m, 12) === fourth) cells.push({ string, fret: m - open + 1, midi: m + 1, blue: true });
          m = next(m);
        }
      });
      return cells;
    };
    let cells = build(low + mod(pc - low, 12));
    if (cells.some((c) => c.fret < 0)) cells = build(low + mod(pc - low, 12) + 12);
    const range = inst.strings.map((_, s) => {
      const f = cells.filter((c) => c.string === s).map((c) => c.fret);
      return [Math.min(...f), Math.max(...f)];
    });
    const frets = cells.map((c) => c.fret);
    return { n: d + 1, cells, lo: Math.min(...frets), hi: Math.max(...frets), range };
  });
}

/** Box positions (ukulele, mandolin): N-notes-per-string runs don't work
 *  when the strings aren't in pitch order (ukulele) or are a 5th apart
 *  (mandolin), so a position is a box of `inst.box + 1` frets starting on
 *  each scale note on the lowest-pitched string, with every scale note
 *  inside it. Cells low to high by pitch, one
 *  spot per pitch (the high G string repeats notes of the E string). */
function boxPositions(inst, sc) {
  const lowS = inst.strings.indexOf(Math.min(...inst.strings)), lowOpen = inst.strings[lowS];
  const blues = sc.scale?.id === 'blues';
  return sc.notes.filter((n) => !n.blue).map((n, d) => {
    const lo = mod(n.pc - lowOpen, 12), hi = lo + inst.box;
    const cells = [];
    inst.strings.forEach((open, string) => {
      for (let fret = lo; fret <= hi; fret++) {
        const midi = stringMidi(inst, string, fret);
        if (midi === null) continue;
        const note = sc.notes.find((x) => x.pc === mod(midi, 12));
        if (note) cells.push({ string, fret, midi, blue: blues && !!note.blue });
      }
    });
    cells.sort((a, b) => a.midi - b.midi || b.string - a.string);
    const uniq = cells.filter((c, i) => i === 0 || c.midi !== cells[i - 1].midi);
    return { n: d + 1, cells: uniq, lo, hi, range: inst.strings.map(() => [lo, hi]) };
  });
}

/** Where a shape sits on the neck (see `alternates`). */
export const shapePosition = (v) => position(v);

/** The easiest shape of a chord that stays inside a position (a fret either
 *  side allowed; open strings only near the nut), else the one nearest it. */
export function shapeInPosition(chord, pos, instId = 'guitar') {
  const ok = (v) => v.frets.every((f, s) => f < 0 || (v.drone && s === 0) || (f === 0 ? pos.lo <= 2 : f >= pos.lo - 1 && f <= pos.hi + 1));
  const all = [voicing(chord, instId), ...voicings(chord, instId)].filter(Boolean);
  const inside = all.filter(ok).sort((a, b) => a.score - b.score);
  if (inside.length) return inside[0];
  const mid = (pos.lo + pos.hi) / 2;
  return [...alternates(chord, instId).list].sort((a, b) => Math.abs(centre(a) - mid) - Math.abs(centre(b) - mid))[0];
}

// ---------------------------------------------------------------- staff + tab

/** Guitar and bass are written an octave above where they sound. */
export const WRITTEN = 12;

/** Staff fields of a spelled note at a sounding MIDI number (written octave;
 *  `w` = written offset, 0 on ukulele). */
const spell = (midi, n, w = WRITTEN) => ({ letter: n.letter, acc: n.acc, octave: octaveOf(midi + w, n.acc) });

/** A position's notes, low to high, as tab notes: { midi, string, fret,
 *  letter, acc, octave, blue, tonic }. `view` is the scale's fretboardView. */
export function positionTab(view, pos) {
  return pos.cells.map((c) => {
    const n = view.notes.find((x) => x.pc === mod(c.midi, 12));
    return { ...spell(c.midi, n, view.inst.written), midi: c.midi, string: c.string, fret: c.fret, blue: c.blue, tonic: n.pc === view.tonic.pc };
  });
}

/** A guitar shape's notes, low string to high, spelled as chord tones. */
export function shapeTab(shape, layer) {
  return shape.frets.flatMap((fret, string) => {
    if (fret < 0) return [];
    const midi = (shape.strings ?? TUNING)[string] + fret;
    const t = layer.tones.find((x) => x.pc === mod(midi, 12));
    return [{ ...spell(midi, t, shape.written ?? WRITTEN), midi, string, fret, fn: t.fn, tonic: t.fn === 'R' }];
  });
}

/** The string and fret for a pitch nearest a given fret (null if off the neck). */
export function placeNote(midi, strings, near) {
  let best = null;
  strings.forEach((open, string) => {
    const fret = midi - open;
    if (fret < 0 || fret > FRETS) return;
    if (!best || Math.abs(fret - near) < Math.abs(best.fret - near)) best = { string, fret };
  });
  return best;
}

/** A chord on bass: its root on the lowest string where it falls on frets
 *  0–4 (E or A on 4-string, B E or A on 5-string), then the other chord
 *  tones upward, each on the string nearest the root's fret. */
export function bassArpeggio(layer, strings = FRETTED[1].strings, written = WRITTEN) {
  let string = 0, fret = mod(layer.root.pc - strings[0], 12);
  while (fret > 4 && string < strings.length - 3) { string++; fret = mod(layer.root.pc - strings[string], 12); }
  const root = strings[string] + fret;
  const out = [{ ...spell(root, layer.root, written), midi: root, string, fret, fn: 'R', tonic: true }];
  let at = root;
  for (const t of layer.tones.slice(1)) {
    at += 1 + mod(t.pc - (at + 1), 12);
    const place = placeNote(at, strings, fret);
    if (place) out.push({ ...spell(at, t, written), midi: at, ...place, fn: t.fn, tonic: false });
  }
  return out;
}

/** The open string nearest a heard pitch (MIDI + cents), and how far off it
 *  is in cents (+ sharp, − flat). Used by the string tuner. */
export function nearestString(midi, cents, strings) {
  const v = midi + cents / 100;
  let best = 0;
  strings.forEach((s, i) => { if (Math.abs(v - s) < Math.abs(v - strings[best])) best = i; });
  return { string: best, open: strings[best], cents: Math.round((v - strings[best]) * 100) };
}
