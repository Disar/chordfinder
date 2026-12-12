// Tin whistle: six holes, diatonic. Fingerings by WRITTEN pitch, as on a D
// whistle (written D4 = all holes closed). Pure data and functions (no DOM)
// so Node can test it.
//
// Source: Wikipedia, "Tin whistle" (Fingering and range; Notation) and its
// chart File:Tin_whistle_fingering_chart_in_D.png: D E F♯ G A B by opening
// holes from the bottom, C♮ as the cross-fingering ○●● ○○○, C♯ all open;
// the second octave uses the same fingerings blown harder, high D with the
// top hole open. The other sharps and flats come from half-holing (the
// article: every note but the lowest of each octave can be flattened by
// half-holing). Soprano whistles are written an octave below the sound.

const NAMES = {
  L1: 'Left index', L2: 'Left middle', L3: 'Left ring',
  R1: 'Right index', R2: 'Right middle', R3: 'Right ring',
};
export const holeName = (id) => NAMES[id] ?? id;

/** Front view, mouthpiece on top; fits the sax diagram box (100 × 240). */
export const WH_DIAGRAM = {
  w: 100, h: 240,
  body: 'M39 38 L39 230 L61 230 L61 38 L58 14 C56 8 44 8 42 14 Z',
  deco: 'M44 30 h12 v5 h-12 Z', // the window
  holes: {
    L1: [50, 62, 6.5], L2: [50, 88, 6.5], L3: [50, 114, 6.5],
    R1: [50, 152, 6.5], R2: [50, 178, 6.5], R3: [50, 204, 6.5],
  },
  under: [],
  hands: [[80, 90, 'L'], [80, 180, 'R']],
  caption: null,
};
export const WH_HOLES = Object.keys(WH_DIAGRAM.holes).map((id) => ({ id, name: holeName(id) }));

const ALL = ['L1', 'L2', 'L3', 'R1', 'R2', 'R3'];
const top = (n) => ALL.slice(0, n); // the top n holes closed
const H = (keys, half) => ({ keys, half: [half] });

/** One octave from written D (offset 0 = D … 11 = C♯). */
const OCTAVE = {
  0: ALL, // D
  1: H(top(5), 'R3'), // D♯/E♭: E with the bottom hole half closed
  2: top(5), // E
  3: H(top(4), 'R2'), // F♮: F♯ with a half hole
  4: top(4), // F♯
  5: top(3), // G
  6: H(top(2), 'L3'), // G♯
  7: top(2), // A
  8: H(top(1), 'L2'), // B♭
  9: top(1), // B
  10: ['L2', 'L3'], // C♮: cross-fingered
  11: [], // C♯: all open
};
const ALTS = {
  10: [{ name: 'Half hole', tip: 'Top hole half closed: another C♮ (in tune on some whistles)', keys: [], half: ['L1'] }],
  12: [{ name: 'All closed', tip: 'Like low D, blown harder (drops to low D more easily)', keys: ALL, half: [] }],
};

export const RANGE = { low: 62, high: 85 }; // written D4 to C♯6: two octaves
export const WH_FAMILY = {
  range: RANGE,
  registers: [
    { id: 'low', name: 'Low', tip: 'Low octave: a gentle, steady breath', from: 62 },
    { id: 'high', name: 'High', tip: 'High octave: the same fingerings, blown harder', from: 74 },
  ],
  line: [62, 81, 69],
  tonicFrom: 62,
  fingerAt: 69,
};

/** Fingerings for a written MIDI note: the standard one first, then
 *  alternates. `keys` = closed holes, `half` = half-covered holes. */
export function whistleFingerings(written) {
  if (written < RANGE.low || written > RANGE.high) return [];
  const off = written - RANGE.low;
  let f = OCTAVE[off % 12];
  if (off === 12) f = top(0).concat(['L2', 'L3', 'R1', 'R2', 'R3']); // high D: top hole open
  const main = Array.isArray(f) ? { keys: f, half: [] } : f;
  return [
    { name: 'Standard', keys: [...main.keys], half: [...main.half] },
    ...(ALTS[off] ?? []).map((a) => ({ name: a.name, tip: a.tip, keys: [...a.keys], half: [...a.half] })),
  ];
}
