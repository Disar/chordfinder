// Recorder: holes, diagram and fingerings by WRITTEN pitch. Pure data and
// functions (no DOM) so Node can test it.
//
// Source: the Woodwind Fingering Guide's basic recorder charts
// (wfg.woodwind.org/recorder, rec_bas_1–3: first, second and third octave),
// read from the chart's hole images (the text column drops the half-covered
// double holes). The same fingerings serve every size: C recorders (soprano,
// tenor) read them from C4, F recorders (alto) from F4 — written at pitch,
// the alto player just learns them a 4th up. Baroque (English) fingering is
// the standard; German fingering differs only on F, F♯ and G♯.

const NAMES = {
  T: 'Thumb (underneath)', L1: 'Left index', L2: 'Left middle', L3: 'Left ring',
  R1: 'Right index', R2: 'Right middle',
  R3a: 'Right ring (big hole of the pair)', R3b: 'Right ring (small hole of the pair)',
  R4a: 'Right pinky (big hole of the pair)', R4b: 'Right pinky (small hole of the pair)',
  foot: 'Foot end closed (on your knee)',
};
export const holeName = (id) => NAMES[id] ?? id;

/** Front view, mouthpiece on top; the thumb hole is drawn dashed beside
 *  hole 1 (it sits underneath). Fits the sax diagram box (100 × 240). */
export const REC_DIAGRAM = {
  w: 100, h: 240,
  body: 'M36 32 L36 222 L32 230 L68 230 L64 222 L64 32 C64 18 58 8 50 8 C42 8 36 18 36 32 Z',
  deco: 'M44 26 h12 v4 h-12 Z', // the window (labium)
  holes: {
    T: [18, 52, 6.5],
    L1: [50, 52, 6], L2: [50, 74, 6], L3: [50, 96, 6],
    R1: [50, 128, 6], R2: [50, 150, 6],
    R3a: [45, 171, 4.5], R3b: [56, 176, 3.3],
    R4a: [45, 196, 4.2], R4b: [55.5, 201, 3.1],
    foot: [50, 235, 4],
  },
  under: ['T', 'foot'],
  hands: [[84, 78, 'L'], [84, 168, 'R']],
  caption: [18, 38, 'thumb'],
};
export const REC_HOLES = Object.keys(REC_DIAGRAM.holes).map((id) => ({ id, name: holeName(id) }));

const L = ['T', 'L1', 'L2', 'L3'];
const R3 = ['R3a', 'R3b'], R4 = ['R4a', 'R4b'];
const P = (keys) => ({ keys: keys.filter((k) => k !== 'T'), half: ['T'] }); // thumb pinched

/** Baroque fingerings on a C recorder, written C4 (60) up to D6 (86). */
const BAROQUE = {
  60: [...L, 'R1', 'R2', ...R3, ...R4],
  61: [...L, 'R1', 'R2', ...R3, 'R4b'], // C♯: the small hole of the pinky pair
  62: [...L, 'R1', 'R2', ...R3],
  63: [...L, 'R1', 'R2', 'R3b'],
  64: [...L, 'R1', 'R2'],
  65: [...L, 'R1', ...R3, ...R4], // forked F
  66: [...L, 'R2', ...R3],
  67: L,
  68: ['T', 'L1', 'L2', 'R1', 'R2', 'R3b'],
  69: ['T', 'L1', 'L2'],
  70: ['T', 'L1', 'L3', 'R1'],
  71: ['T', 'L1'],
  72: ['T', 'L2'],
  73: ['L1', 'L2'], // thumb off
  74: ['L2'],
  75: ['L2', 'L3', 'R1', 'R2', ...R3],
  76: P([...L, 'R1', 'R2']), // from E: thumb pinched, the low fingerings again
  77: P([...L, 'R1', ...R3]),
  78: P([...L, 'R2']),
  79: P(L),
  80: P(['L1', 'L2', 'R1']),
  81: P(['L1', 'L2']),
  82: P(['L1', 'L2', 'R1', 'R2', ...R3]),
  83: P(['L1', 'L2', 'R1', 'R2']),
  84: P(['L1', 'R1', 'R2']),
  85: P(['L1', 'L3', 'R1', ...R3, 'foot']), // C♯6: close the foot on the knee
  86: P(['L1', 'L3', 'R1', ...R3]),
};
/** German fingering: a plain F, at the cost of F♯ and G♯. */
const GERMAN = {
  ...BAROQUE,
  65: [...L, 'R1'],
  66: [...L, 'R2', ...R3, ...R4],
  68: ['T', 'L1', 'L2', 'R1', 'R2'],
  77: P([...L, 'R1']),
  78: P([...L, 'R2', ...R4]),
};
const ALTS = {
  71: [{ name: 'Thumb, 2 + 3', tip: 'Smoother next to C (just move the first finger)', keys: ['T', 'L2', 'L3'] }],
  73: [{ name: 'Thumb only', tip: 'Next to C: just lift the 2nd finger', keys: ['T'] }],
};

/** C range of the chart: written C4–D6; F recorders read it a 4th up. */
const C_RANGE = { low: 60, high: 86 };

export const REC_MODELS = [
  { id: 'baroque', name: 'Baroque', tip: 'Baroque (English) fingering: the usual one; F is a forked fingering', chart: BAROQUE },
  { id: 'german', name: 'German', tip: 'German fingering: an easier F, but F♯ and G♯ come out of tune. Mostly cheap school recorders', chart: GERMAN },
];
export const recModel = (id) => REC_MODELS.find((m) => m.id === id) ?? REC_MODELS[0];

/** Range, registers, guide-line range and default fingering note of a
 *  recorder; `fing` = semitones its fingering sits above a C recorder's
 *  (5 on F recorders). All in written pitch. */
export function recFamily(fing = 0) {
  return {
    range: { low: C_RANGE.low + fing, high: C_RANGE.high + fing },
    registers: [
      { id: 'low', name: 'Low', tip: 'Low: thumb hole closed', from: 60 + fing },
      { id: 'mid', name: 'Middle', tip: 'Middle: thumb off, C♯ to D♯ (on C recorders)', from: 73 + fing },
      { id: 'high', name: 'High', tip: 'High: thumb pinched (hole half open)', from: 76 + fing },
    ],
    line: [62 + fing, 79 + fing, 69 + fing],
    tonicFrom: C_RANGE.low + fing,
    fingerAt: 67 + fing,
  };
}

/** Fingerings for a written MIDI note: the standard one first, then
 *  alternates. `keys` = closed holes, `half` = half-covered (the pinched
 *  thumb). `fing` as in recFamily. */
export function recFingerings(written, model = 'baroque', fing = 0) {
  const n = written - fing, main = recModel(model).chart[n];
  if (!main) return [];
  const f = Array.isArray(main) ? { keys: main, half: [] } : main;
  return [
    { name: 'Standard', keys: [...f.keys], half: [...f.half] },
    ...(ALTS[n] ?? []).map((a) => ({ name: a.name, tip: a.tip, keys: [...a.keys], half: [] })),
  ];
}
