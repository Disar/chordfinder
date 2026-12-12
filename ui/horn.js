// Wind-instrument (sax) view: transposition, playable range, scales laid out
// across that range, and note naming (letters, Dutch, fixed do, movable do).
// Pure functions only (no DOM) so Node can test it.
//
// "Written" pitch is what the player reads; "concert" (sounding) pitch is what
// a piano plays. The app's root picker is always concert pitch.

import { LETTERS, MODES, QUALITIES, mod, accidentalFor, noteName, spellKey, modeById } from './theory.js';
import { ocModel } from './ocarina.js';
import { recFamily } from './recorder.js';
import { BRASS_FAMILY, bass4Family } from './brass.js';
import { WH_FAMILY } from './whistle.js';
import { fluteFamily } from './flute.js';
import { CL_FAMILY } from './clarinet.js';
import { tromboneFamily } from './trombone.js';
import { voiceFamily } from './voice.js';
import { KAL_FAMILY } from './kalimba.js';
import { HARP_FAMILY } from './harmonica.js';

const NATURAL = [0, 2, 4, 5, 7, 9, 11];

/** shift: semitones the written note sits ABOVE the sounding note.
 *  letters: the same interval in letter steps (keeps spelling correct). */
/*  sounds: how it sounds against the written note (for the title line).
 *  gm: General MIDI program for exported melodies. bassConcert: concert
 *  pitch is shown in bass clef. family: 'sax' | 'ocarina' | 'recorder' (range, registers,
 *  fingering chart). */
export const INSTRUMENTS = [
  { id: 'soprano', family: 'sax', name: 'Soprano sax', key: 'B♭', shift: 2, letters: 1, interval: 'a major 2nd', gm: 64 },
  { id: 'alto', family: 'sax', name: 'Alto sax', key: 'E♭', shift: 9, letters: 5, interval: 'a major 6th', gm: 65 },
  { id: 'tenor', family: 'sax', name: 'Tenor sax', key: 'B♭', shift: 14, letters: 8, interval: 'an octave and a major 2nd', gm: 66, bassConcert: true },
  { id: 'bari', family: 'sax', name: 'Baritone sax', key: 'E♭', shift: 21, letters: 12, interval: 'an octave and a major 6th', gm: 67, bassConcert: true },
  // 12-hole ocarinas share one fingering chart; "written" = the fingered
  // note, as on an Alto C (which sounds as written).
  { id: 'oc-soprano', family: 'ocarina', name: 'Soprano C ocarina', key: 'C', shift: -12, letters: -7, sounds: 'an octave higher than written', gm: 79 },
  { id: 'oc-alto', family: 'ocarina', name: 'Alto C ocarina', key: 'C', shift: 0, letters: 0, sounds: 'as written', gm: 79 },
  { id: 'oc-altog', family: 'ocarina', name: 'Alto G ocarina', key: 'G', shift: 5, letters: 3, interval: 'a perfect 4th', gm: 79 },
  { id: 'oc-altof', family: 'ocarina', name: 'Alto F ocarina', key: 'F', shift: 7, letters: 4, interval: 'a perfect 5th', gm: 79 },
  { id: 'oc-tenor', family: 'ocarina', name: 'Tenor C ocarina', key: 'C', shift: 12, letters: 7, interval: 'an octave', gm: 79 },
  { id: 'oc-bass', family: 'ocarina', name: 'Bass C ocarina', key: 'C', shift: 24, letters: 14, interval: 'two octaves', gm: 79, bassConcert: true },
  // Recorders read at pitch (soprano an octave down); `fing` = how far the
  // fingering chart sits above a C recorder's (F recorders: a 4th).
  { id: 'rec-soprano', family: 'recorder', name: 'Soprano recorder', key: 'C', shift: -12, letters: -7, sounds: 'an octave higher than written', gm: 74 },
  { id: 'rec-alto', family: 'recorder', name: 'Alto recorder', key: 'F', shift: 0, letters: 0, sounds: 'as written', fing: 5, gm: 74 },
  { id: 'rec-tenor', family: 'recorder', name: 'Tenor recorder', key: 'C', shift: 0, letters: 0, sounds: 'as written', gm: 74 },
  // Valve brass in treble clef: one written chart (brass.js). GM 56 =
  // trumpet, 58 = tuba (nearest to a euphonium), 60 = French horn.
  { id: 'tpt', family: 'brass', name: 'Trumpet', key: 'B♭', shift: 2, letters: 1, interval: 'a major 2nd', gm: 56 },
  { id: 'tpt-c', family: 'brass', name: 'C trumpet', key: 'C', shift: 0, letters: 0, sounds: 'as written', gm: 56 },
  { id: 'cornet', family: 'brass', name: 'Cornet', key: 'B♭', shift: 2, letters: 1, interval: 'a major 2nd', gm: 56 },
  { id: 'flugel', family: 'brass', name: 'Flugelhorn', key: 'B♭', shift: 2, letters: 1, interval: 'a major 2nd', gm: 56 },
  { id: 'althorn', family: 'brass', name: 'Alto horn', key: 'E♭', shift: 9, letters: 5, interval: 'a major 6th', gm: 60 },
  // Flutes: one Boehm chart (flute.js); `low` = lowest written note.
  { id: 'flute', family: 'flute', name: 'Flute', key: 'C', shift: 0, letters: 0, sounds: 'as written', gm: 73 },
  { id: 'piccolo', family: 'flute', name: 'Piccolo', key: 'C', shift: -12, letters: -7, sounds: 'an octave higher than written', low: 62, gm: 72 },
  { id: 'altflute', family: 'flute', name: 'Alto flute', key: 'G', shift: 5, letters: 3, interval: 'a perfect 4th', gm: 73 },
  // Clarinets: one Boehm chart (clarinet.js), written in treble clef.
  { id: 'cl-bb', family: 'clarinet', name: 'Clarinet', key: 'B♭', shift: 2, letters: 1, interval: 'a major 2nd', gm: 71 },
  { id: 'cl-a', family: 'clarinet', name: 'A clarinet', key: 'A', shift: 3, letters: 2, interval: 'a minor 3rd', gm: 71 },
  { id: 'cl-eb', family: 'clarinet', name: 'E♭ clarinet', key: 'E♭', shift: -3, letters: -2, sounds: 'a minor 3rd higher than written', gm: 71 },
  { id: 'cl-bass', family: 'clarinet', name: 'Bass clarinet', key: 'B♭', shift: 14, letters: 8, interval: 'an octave and a major 2nd', gm: 71, bassConcert: true },
  // Trombone (trombone.js, slide positions by concert pitch): bass clef at
  // pitch, or the B♭ treble-clef part of Dutch fanfares (like the baritone).
  { id: 'tbn', family: 'trombone', name: 'Trombone', key: 'C', shift: 0, letters: 0, sounds: 'as written (bass clef)', gm: 57, bassClef: true },
  { id: 'tbn-tc', family: 'trombone', name: 'Trombone (treble clef)', key: 'B♭', shift: 14, letters: 8, interval: 'an octave and a major 2nd', gm: 57, bassConcert: true },
  // Tin whistles: written as fingered on a D whistle (C whistles often read
  // D-whistle music), soprano whistles an octave below the sound.
  // Voice (voice.js): no fingerings. Tenor reads treble clef an octave up;
  // baritone and bass read bass clef. GM 53 = Voice Oohs.
  // 17-key kalimba in C (kalimba.js): sounds as written, diatonic. GM 108.
  // Diatonic harmonica (harmonica.js): tab and written notes as on a C harp;
  // other keys sound transposed. GM 22.
  { id: 'harp-c', family: 'harmonica', name: 'Harmonica in C', key: 'C', shift: 0, letters: 0, sounds: 'as written', gm: 22 },
  { id: 'harp-g', family: 'harmonica', name: 'Harmonica in G', key: 'G', shift: 5, letters: 3, interval: 'a perfect 4th', gm: 22 },
  { id: 'harp-a', family: 'harmonica', name: 'Harmonica in A', key: 'A', shift: 3, letters: 2, interval: 'a minor 3rd', gm: 22 },
  { id: 'harp-bb', family: 'harmonica', name: 'Harmonica in B♭', key: 'B♭', shift: 2, letters: 1, interval: 'a major 2nd', gm: 22 },
  { id: 'harp-d', family: 'harmonica', name: 'Harmonica in D', key: 'D', shift: -2, letters: -1, sounds: 'a major 2nd higher than written', gm: 22 },
  { id: 'harp-f', family: 'harmonica', name: 'Harmonica in F', key: 'F', shift: -5, letters: -3, sounds: 'a perfect 4th higher than written', gm: 22 },
  { id: 'kalimba', family: 'kalimba', name: '17-key kalimba', key: 'C', shift: 0, letters: 0, sounds: 'as written', gm: 108 },
  { id: 'vc-soprano', family: 'voice', voice: 'soprano', name: 'Soprano', key: 'C', shift: 0, letters: 0, sounds: 'as written', gm: 53 },
  { id: 'vc-mezzo', family: 'voice', voice: 'mezzo', name: 'Mezzo-soprano', key: 'C', shift: 0, letters: 0, sounds: 'as written', gm: 53 },
  { id: 'vc-alto', family: 'voice', voice: 'alto', name: 'Alto', key: 'C', shift: 0, letters: 0, sounds: 'as written', gm: 53 },
  { id: 'vc-tenor', family: 'voice', voice: 'tenor', name: 'Tenor', key: 'C', shift: 12, letters: 7, interval: 'an octave', gm: 53, bassConcert: true },
  { id: 'vc-baritone', family: 'voice', voice: 'baritone', name: 'Baritone', key: 'C', shift: 0, letters: 0, sounds: 'as written (bass clef)', gm: 53, bassClef: true },
  { id: 'vc-bass', family: 'voice', voice: 'bass', name: 'Bass', key: 'C', shift: 0, letters: 0, sounds: 'as written (bass clef)', gm: 53, bassClef: true },
  { id: 'wh-d', family: 'whistle', name: 'D whistle', key: 'D', shift: -12, letters: -7, sounds: 'an octave higher than written', gm: 78 },
  { id: 'wh-c', family: 'whistle', name: 'C whistle', key: 'C', shift: -10, letters: -6, sounds: 'a minor 7th higher than written (read as a D whistle)', gm: 78 },
  { id: 'wh-lowd', family: 'whistle', name: 'Low D whistle', key: 'D', shift: 0, letters: 0, sounds: 'as written', gm: 78 },
  { id: 'baritone', family: 'brass', name: 'Baritone / euphonium (treble clef)', key: 'B♭', shift: 14, letters: 8, interval: 'an octave and a major 2nd', gm: 58, bassConcert: true },
  // 4 valves, bass clef at concert pitch (brass.js bass4…): `drop` = half
  // steps below the euphonium's fingerings.
  { id: 'euph', family: 'brass', name: 'Euphonium (bass clef)', key: 'B♭', shift: 0, letters: 0, sounds: 'as written (bass clef)', gm: 58, bassClef: true, valves4: true, drop: 0 },
  { id: 'tuba-eb', family: 'brass', name: 'E♭ tuba', key: 'E♭', shift: 0, letters: 0, sounds: 'as written (bass clef)', gm: 58, bassClef: true, valves4: true, drop: 7 },
  // French horn (brass.js horn…): written in F; the double horn's thumb valve
  // switches to the B♭ side.
  { id: 'horn-f', family: 'brass', name: 'Horn in F', key: 'F', shift: 7, letters: 4, interval: 'a perfect 5th', gm: 60, horn: 'single' },
  { id: 'horn', family: 'brass', name: 'Double horn (F/B♭)', key: 'F', shift: 7, letters: 4, interval: 'a perfect 5th', gm: 60, horn: 'double' },
  { id: 'tuba-bb', family: 'brass', name: 'BB♭ tuba', key: 'B♭', shift: 0, letters: 0, sounds: 'as written (bass clef)', gm: 58, bassClef: true, valves4: true, drop: 12 },
];
export const instrumentById = (id) => INSTRUMENTS.find((i) => i.id === id) ?? INSTRUMENTS[1];
export const instrumentsOf = (family) => INSTRUMENTS.filter((i) => i.family === family);
/** "sounds a major 6th lower than written", "sounds as written" … */
export const soundsLine = (inst) => `sounds ${inst.sounds ?? `${inst.interval} lower than written`}`;

/** Every sax shares one written range: low B♭3 to high F♯6 (no altissimo). */
export const SAX_RANGE = { low: 58, high: 90 };

/** Registers by WRITTEN pitch: the octave key comes in at middle D (D5),
 *  the palm keys at high D (D6). */
export const REGISTERS = [
  { id: 'low', name: 'Low', tip: 'Low register: no octave key', from: SAX_RANGE.low },
  { id: 'mid', name: 'Middle', tip: 'Middle register: octave key, from middle D', from: 74 },
  { id: 'high', name: 'High', tip: 'High register: palm keys, from high D', from: 86 },
];

export const FAMILIES = {
  sax: { range: SAX_RANGE, registers: REGISTERS, line: [60, 76, 68], tonicFrom: 62, fingerAt: 67 },
};
/** Range, registers etc. of an instrument; `model` = ocarina model id. */
export function familyOf(inst, model = null) {
  if (inst.family === 'recorder') return recFamily(inst.fing ?? 0);
  if (inst.family === 'brass') return inst.valves4 ? bass4Family(inst.drop) : BRASS_FAMILY;
  if (inst.family === 'whistle') return WH_FAMILY;
  if (inst.family === 'flute') return fluteFamily(inst.low);
  if (inst.family === 'clarinet') return CL_FAMILY;
  if (inst.family === 'trombone') return tromboneFamily(inst.shift ?? 0);
  if (inst.family === 'voice') return voiceFamily(inst.voice, inst.shift);
  if (inst.family === 'kalimba') return KAL_FAMILY;
  if (inst.family === 'harmonica') return HARP_FAMILY;
  if (inst.family !== 'ocarina') return FAMILIES.sax;
  const m = ocModel(model);
  return { range: m.range, registers: m.registers, line: m.line, tonicFrom: m.range.low, fingerAt: m.fingerAt };
}
/** `inst`: an instrument, or a family id (sax, ocarina). */
export const registerOf = (written, inst = 'sax', model = null) =>
  [...familyOf(typeof inst === 'string' ? { family: inst } : inst, model).registers].reverse().find((r) => written >= r.from).id;

/** Scales other than the current mode. iv: [semitones, letter step, alt
 *  letter step?]; with an alternative the spelling with fewer accidentals
 *  wins (blues ♭5: G♭ in C, but A rather than B𝄫 in E♭). */
export const SCALES = [
  { id: 'mode', name: 'Mode' },
  { id: 'majpent', name: 'Major pentatonic', short: 'Major pent.', ref: 'ionian', minor: false,
    iv: [[0, 0], [2, 1], [4, 2], [7, 4], [9, 5]] },
  { id: 'minpent', name: 'Minor pentatonic', short: 'Minor pent.', ref: 'aeolian', minor: true,
    iv: [[0, 0], [3, 2], [5, 3], [7, 4], [10, 6]] },
  { id: 'blues', name: 'Blues', ref: 'aeolian', minor: true,
    iv: [[0, 0], [3, 2], [5, 3], [6, 4, 3], [7, 4], [10, 6]], blue: 6 },
];
export const scaleById = (id) => SCALES.find((s) => s.id === id) ?? SCALES[0];

const isMinor = (scale, mode) => (scale.id === 'mode' ? mode.tonic !== 'I' : scale.minor);

/** The scale on pitch class `pc`, spelled. The tonic spelling comes from the
 *  mode (or the scale's reference mode), so it has the fewest accidentals. */
export function spelledScale(pc, mode, scaleId) {
  const scale = scaleById(scaleId);
  const key = spellKey(pc, scale.id === 'mode' ? mode : modeById(scale.ref));
  const tonic = { letter: key.letter, acc: key.acc, pc: key.pc, name: key.name };
  const iv = scale.id === 'mode' ? mode.steps.map((s, d) => [s, d]) : scale.iv;
  const notes = iv.map(([semis, ...steps]) => {
    const p = mod(pc + semis, 12);
    const best = steps.map((st) => {
      const l = mod(tonic.letter + st, 7);
      return { letter: l, acc: accidentalFor(l, p) };
    }).sort((a, b) => Math.abs(a.acc) - Math.abs(b.acc))[0];
    return { ...best, pc: p, semis, name: noteName(best.letter, best.acc), blue: semis === scale.blue };
  });
  return { scale, tonic, notes, minor: isMinor(scale, mode) };
}

/** Spelling for notes outside the scale, following the key's sharps or flats. */
function chromatic(pc, notes) {
  const flats = notes.some((n) => n.acc < 0), sharps = notes.some((n) => n.acc > 0);
  const opts = { 1: [[1, -1], [0, 1]], 3: [[2, -1], [1, 1]], 6: [[4, -1], [3, 1]], 8: [[5, -1], [4, 1]], 10: [[6, -1], [5, 1]] }[pc];
  if (!opts) { const l = NATURAL.indexOf(pc); return { letter: l, acc: 0 }; }
  // No accidentals in the key (C major): C♯ E♭ F♯ A♭ B♭, the usual choices.
  const [flat, sharp] = opts;
  const [letter, acc] = flats ? flat : sharps ? sharp : pc === 1 || pc === 6 ? sharp : flat;
  return { letter, acc };
}

/** Scientific octave of a spelled note (B♯4 and C♭5 keep their letter's octave). */
export const octaveOf = (midi, acc) => Math.floor((midi - acc) / 12) - 1;

// ---------------------------------------------------------------- chords

/** Chord-tone label from [semitones, letter steps] above the root. */
function toneFn(semi, step) {
  return { 0: 'R', 1: semi >= 12 ? '9' : '2', 2: '3', 3: '4', 4: '5', 5: '6', 6: '7' }[step];
}

/** A chord from theory.js (spelled in the concert key `ck`) re-spelled in
 *  `key` (the same key in another pitch), with its chord-scale: the notes
 *  of the key — or, for a borrowed chord, of the parallel mode it comes from
 *  (Fm7 in C major → C minor's notes, F Dorian) — with each chord tone
 *  replacing the note on the same letter. `changes` lists what differs from
 *  the key. Scale is rotated to start on the chord root. */
export function chordLayer(chord, ck, key) {
  const deg = mod(chord.letter - ck.letter, 7);
  const rl = mod(key.letter + deg, 7), rpc = mod(chord.pc + key.pc - ck.pc, 12);
  const q = QUALITIES[chord.quality];
  const tones = q.iv.map(([semi, step]) => {
    const l = mod(rl + step, 7), pc = mod(rpc + semi, 12);
    return { letter: l, acc: accidentalFor(l, pc), pc, fn: toneFn(semi, step), step };
  });
  // Guide tones: 3rd and 7th. A triad has no 7th (use the root); sus and
  // power chords have no 3rd (use the suspended note, else the 5th).
  const third = tones.find((t) => t.step === 2) ?? tones.find((t) => t.step === 3 || t.step === 1) ?? tones.find((t) => t.step === 4);
  const seventh = tones.find((t) => t.step === 6) ?? tones[0];
  for (const t of tones) t.guide = t === third || t === seventh;

  const borrowed = chord.source && chord.source !== 'secondary';
  const base = borrowed
    ? chord.source.steps.map((s, d) => {
      const l = mod(key.letter + d, 7), pc = mod(key.pc + s, 12);
      return { letter: l, acc: accidentalFor(l, pc), pc };
    })
    : key.scale;
  const start = base.findIndex((n) => n.letter === rl);
  const changes = [];
  const scale = [...base.slice(start), ...base.slice(0, start)].map((n) => {
    const out = tones.find((x) => x.letter === n.letter) ?? { letter: n.letter, acc: n.acc, pc: n.pc };
    const k = key.scale.find((x) => x.letter === n.letter);
    if (out.pc !== k.pc) changes.push({ from: k, to: out });
    return out;
  });
  const steps = scale.map((n) => mod(n.pc - rpc, 12));
  const scaleMode = MODES.find((m) => m.steps.every((s, i) => s === steps[i])) ?? null;
  const root = { letter: rl, acc: accidentalFor(rl, rpc), pc: rpc };
  return { root, sfx: q.sfx, tones, scale, scaleMode, changes, third, seventh };
}

/** Chord symbol in the given note-name style ('dutch' keeps letters, as on
 *  Dutch lead sheets). */
export const chordSymbol = (layer, style) =>
  formatNote(layer.root.letter, layer.root.acc, style === 'fixed' ? 'fixed' : 'letters') + layer.sfx;

/** A smooth line through each chord's guide tones (3rd or 7th, whichever is
 *  nearest the previous note), kept in the middle of the horn: written
 *  C4–E5 on sax (C5–E6 on ocarina), starting on the first chord's 3rd
 *  near A♭4 (A♭5). Returns one note per
 *  chord, in displayed pitch (`midi`) and sounding pitch (`sound`). */
export function guideLine(layers, inst, pitch = 'written', model = null) {
  const shown = pitch === 'written' ? inst.shift : 0;
  const [wl, wh, wm] = familyOf(inst, model).line;
  const lo = wl - inst.shift + shown, hi = wh - inst.shift + shown, mid = wm - inst.shift + shown;
  const place = (pc) => lo + mod(pc - lo, 12);
  let prev = null;
  return layers.map((l, i) => {
    const opts = l.tones.filter((t) => t.guide).flatMap((t) => [place(t.pc), place(t.pc) + 12]
      .filter((m) => m <= hi).map((m) => ({ m, t })));
    let pick;
    if (i === 0) {
      // Nearest the middle; on a tie the upper note, which speaks better.
      pick = opts.filter((o) => o.t === l.third).sort((a, b) => Math.abs(a.m - mid) - Math.abs(b.m - mid) || b.m - a.m)[0] ?? opts[0];
    } else {
      pick = opts.sort((a, b) => Math.abs(a.m - prev) - Math.abs(b.m - prev) || (a.t === l.third ? -1 : 1))[0];
    }
    prev = pick.m;
    return { midi: pick.m, sound: pick.m - shown, letter: pick.t.letter, acc: pick.t.acc, pc: pick.t.pc, fn: pick.t.fn };
  });
}

// ---------------------------------------------------------------- view

/** Everything the sax view shows for one instrument, key and scale.
 *  pitch: 'written' | 'concert' — which pitch the cells are labelled in.
 *  chord: a concert chord from theory.js to show instead of the scale.
 *  model: the ocarina model (ocarina.js), which sets the range. */
export function hornView({ instrumentId, model = null, pitch = 'written', rootPc, modeId, scaleId = 'mode', chord = null }) {
  const inst = instrumentById(instrumentId), mode = modeById(modeId);
  const written = pitch === 'written';
  const shown = written ? inst.shift : 0, other = written ? 0 : inst.shift;
  const key = spellKey(mod(rootPc + shown, 12), mode), otherKey = spellKey(mod(rootPc + other, 12), mode);
  const keyTonic = { letter: key.letter, acc: key.acc, pc: key.pc };
  let disp, alt, layer = null;
  if (chord) {
    const ck = spellKey(rootPc, mode);
    layer = chordLayer(chord, ck, key);
    const altLayer = chordLayer(chord, ck, otherKey);
    disp = { tonic: layer.root, notes: layer.scale, scale: null, minor: mode.tonic !== 'I' };
    alt = { notes: altLayer.scale };
  } else {
    disp = spelledScale(mod(rootPc + shown, 12), mode, scaleId);
    alt = spelledScale(mod(rootPc + other, 12), mode, scaleId);
  }
  const range = familyOf(inst, model).range;
  const low = range.low - inst.shift + shown, high = range.high - inst.shift + shown;
  const cells = [];
  for (let m = low; m <= high; m++) {
    const i = disp.notes.findIndex((n) => n.pc === mod(m, 12));
    const n = i >= 0 ? disp.notes[i] : chromatic(mod(m, 12), disp.notes);
    const om = m - shown + other;
    const o = i >= 0 ? alt.notes[i] : chromatic(mod(om, 12), alt.notes);
    cells.push({
      midi: m, sound: m - shown, pc: mod(m, 12), letter: n.letter, acc: n.acc, octave: octaveOf(m, n.acc),
      inScale: i >= 0, index: i, tonic: i === 0, blue: !!n.blue, fn: n.fn ?? null, guide: !!n.guide,
      register: registerOf(m - shown + inst.shift, inst, model),
      other: { letter: o.letter, acc: o.acc, octave: octaveOf(om, o.acc) },
    });
  }
  return {
    inst, mode, pitch, layer, keyTonic,
    tonic: disp.tonic, scale: disp.scale, notes: disp.notes, minor: disp.minor,
    key, otherKey, cells,
  };
}

// ---------------------------------------------------------------- naming

const FIXED_DO = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
const accSym = (acc) => (acc > 0 ? '♯'.repeat(acc) : '♭'.repeat(-acc));

/** style: 'letters' (B♭), 'dutch' (Bes, Fis, Es, As) or 'fixed' (Si♭). */
export function formatNote(letter, acc, style = 'letters') {
  if (style === 'fixed') return FIXED_DO[letter] + accSym(acc);
  if (style !== 'dutch') return noteName(letter, acc);
  const base = LETTERS[letter];
  if (acc > 0) return base + 'is'.repeat(acc);
  if (acc < 0) return base + (base === 'E' || base === 'A' ? 's' + 'es'.repeat(-acc - 1) : 'es'.repeat(-acc));
  return base;
}

const DO_BASE = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Ti'];
const LA_BASE = ['La', 'Ti', 'Do', 'Re', 'Mi', 'Fa', 'Sol'];
const RAISE = { Do: 'Di', Re: 'Ri', Fa: 'Fi', Sol: 'Si', La: 'Li' };
const LOWER = { Re: 'Ra', Mi: 'Me', Sol: 'Se', La: 'Le', Ti: 'Te' };
const AEOLIAN = [0, 2, 3, 5, 7, 8, 10];

/** How far a note is from the plain scale degree (-1 = lowered, +1 = raised). */
function alteration(note, tonic, ref) {
  const deg = mod(note.letter - tonic.letter, 7);
  let a = mod(note.pc - tonic.pc, 12) - ref[deg];
  if (a > 6) a -= 12;
  if (a < -6) a += 12;
  return { deg, a };
}

/** Movable-do syllable of a note in the key of `tonic` (Do = tonic).
 *  la: minor keys La-based (tonic = La) instead of Do-based (♭3 = Me). */
export function solfa(note, tonic, { minor = false, la = false } = {}) {
  const laBased = minor && la;
  const { deg, a } = alteration(note, tonic, laBased ? AEOLIAN : NATURAL);
  const base = (laBased ? LA_BASE : DO_BASE)[deg];
  if (a === 0) return base;
  if (a === 1 && RAISE[base]) return RAISE[base];
  if (a === -1 && LOWER[base]) return LOWER[base];
  return base + accSym(a);
}

/** Scale-degree number against the major scale: 1, 2, ♭3, ♯4, ♭7 … */
export function degreeLabel(note, tonic) {
  const { deg, a } = alteration(note, tonic, NATURAL);
  return accSym(a) + (deg + 1);
}
