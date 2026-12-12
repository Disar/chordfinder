// Ocarina models: holes, diagram layouts and fingerings by WRITTEN pitch
// (the fingered note, as on a C ocarina). Pure data and functions (no DOM)
// so Node can test it.
//
// Sources:
// - 12-hole: Wikipedia's "Fingering chart for a 12-hole alto ocarina in C"
//   (Ocarina_12_hole_fingering_chart.svg, follows the STL 12-hole booklet),
//   read from the SVG shapes; agrees with pureocarinas.com where it states a
//   note. Sub-holes by both middle fingers (Taiwanese layout). This is the
//   kind of ocarina Zelda's Ocarina of Time replicas are made as.
// - 10-hole: the same holes without sub-holes ("almost identical" fingering,
//   range C–F, pureocarinas.com); C♯ and D♯ from pureocarinas.com's
//   accidentals chart (right pinky half covered / pinky down with ring up).
// - 6-hole pendant: Wikipedia's Ocarina_6_hole_fingering_chart.svg (follows
//   Fosdick's "The Ocarina Course: 6 & 4 Hole Pendants" and STL's booklet).
// - 4-hole English pendant: the 6-hole chart without thumbs, C5–C6; matches
//   the public-domain "4-hole Ocarina fingerings.jpg" on Wikimedia Commons.
// Double and triple chamber ocarinas are left out: their fingerings differ
// by maker and system (pureocarinas.com), with no standard chart.

const NAMES = {
  Li: 'Left index', Lm: 'Left middle', Lr: 'Left ring', Lp: 'Left pinky',
  Ri: 'Right index', Rm: 'Right middle', Rr: 'Right ring', Rp: 'Right pinky',
  Lsub: 'Left sub-hole (slide the left middle finger over both)',
  Rsub: 'Right sub-hole (slide the right middle finger over both)',
  LT: 'Left thumb (underneath)', RT: 'Right thumb (underneath)',
};
export const holeName = (id) => NAMES[id] ?? id;

// ---------------------------------------------------------------- transverse

/** Top view, mouthpiece toward the player; thumb holes drawn below. */
const TRANSVERSE = {
  w: 200, h: 126,
  body: 'M10 52 C8 30 50 18 100 20 C150 22 192 26 192 44 C192 60 160 66 128 68 L106 70 L106 92 L84 92 L84 70 C40 72 12 70 10 52 Z',
  holes: {
    Li: [26, 48, 8.5], Lm: [47, 42, 8.5], Lr: [68, 36, 8], Lp: [88, 30, 7],
    Lsub: [51, 60, 4.5],
    Ri: [122, 50, 8.5], Rm: [143, 44, 8], Rr: [163, 39, 7.5], Rp: [181, 38, 6.5],
    Rsub: [139, 29, 4.5],
    LT: [44, 108, 7.5], RT: [144, 108, 7.5],
  },
  hands: [[20, 14, 'L'], [176, 16, 'R']],
  caption: [95, 124, 'thumbs (underneath)'],
};
const without = (d, ...ids) => ({ ...d, holes: Object.fromEntries(Object.entries(d.holes).filter(([k]) => !ids.includes(k))) });

const ALL = ['Li', 'Lm', 'Lr', 'Lp', 'Ri', 'Rm', 'Rr', 'Rp', 'LT', 'RT'];
const LEFT = ['Li', 'Lm', 'Lr', 'Lp', 'LT', 'RT'];
const minus = (list, ...out) => list.filter((h) => !out.includes(h));

/** Closed holes per written MIDI note, C5 and up: the same on 10 and 12 holes. */
const TRANSVERSE_UP = {
  72: ALL, // C5: every main hole closed
  74: minus(ALL, 'Rp'),
  76: minus(ALL, 'Rp', 'Rr'),
  77: [...LEFT, 'Ri'],
  78: [...LEFT, 'Rr'],
  79: LEFT, // G5: right hand off
  80: [...minus(LEFT, 'Lr'), 'Rr'],
  81: minus(LEFT, 'Lr'),
  82: [...minus(LEFT, 'Lr', 'Lm'), 'Rr'],
  83: minus(LEFT, 'Lr', 'Lm'),
  84: ['Lp', 'LT', 'RT'], // C6
  85: ['Lp', 'Rr', 'RT'],
  86: ['Lp', 'RT'], // D6: left thumb off
  87: ['Lp', 'Rr'],
  88: ['Lp'], // E6: right thumb off
  89: [], // F6: everything open
};
const E6_ALT = { 88: [{ name: 'Right thumb', tip: 'Some charts (Italian style) keep the right thumb down and lift the left pinky instead', keys: ['RT'] }] };

const TWELVE = {
  ...TRANSVERSE_UP,
  69: [...ALL, 'Lsub', 'Rsub'], // A4: both sub-holes
  70: [...ALL, 'Lsub'],
  71: [...ALL, 'Rsub'], // B4
  73: [...minus(ALL, 'Rp'), 'Rsub'],
  75: [...minus(ALL, 'Rp', 'Rr'), 'Rsub'],
};
const TEN = {
  ...TRANSVERSE_UP,
  73: { keys: minus(ALL, 'Rp'), half: ['Rp'] }, // C♯5: half the right pinky
  75: [...minus(ALL, 'Rp', 'Rr'), 'Rp'], // D♯5: E with the pinky down
};

// ---------------------------------------------------------------- pendants

/** Front view, mouthpiece at the bottom; thumb holes drawn below. */
const PENDANT = {
  w: 124, h: 126,
  body: 'M62 8 C92 8 108 30 108 54 C108 74 96 86 74 92 L74 104 L50 104 L50 92 C28 86 16 74 16 54 C16 30 32 8 62 8 Z',
  holes: { Li: [44, 38, 9.5], Ri: [80, 38, 7], Lm: [44, 66, 11], Rm: [80, 66, 11], LT: [20, 110, 8], RT: [104, 110, 8] },
  hands: [[14, 30, 'L'], [118, 30, 'R']],
  caption: [62, 122, 'thumbs'],
};
const FOUR = ['Li', 'Ri', 'Lm', 'Rm'];
const PEND = (keys, thumbs = true) => (thumbs ? [...keys, 'LT', 'RT'] : keys);
/** Pendant fingerings C5–C6 (both thumbs down on the 6-hole). */
const pendant = (thumbs) => ({
  72: PEND(FOUR, thumbs),
  73: { keys: PEND(['Li', 'Lm', 'Rm'], thumbs), half: ['Ri'] },
  74: PEND(['Li', 'Lm', 'Rm'], thumbs),
  75: { keys: PEND(['Li', 'Ri', 'Lm'], thumbs), half: ['Rm'] },
  76: PEND(['Li', 'Ri', 'Lm'], thumbs),
  77: PEND(['Li', 'Lm'], thumbs),
  78: PEND(['Ri', 'Lm', 'Rm'], thumbs),
  79: PEND(['Lm', 'Rm'], thumbs),
  80: PEND(['Ri', 'Lm'], thumbs),
  81: PEND(['Lm'], thumbs),
  82: PEND(['Rm'], thumbs),
  83: PEND(['Ri'], thumbs),
  84: PEND([], thumbs),
});
const SIX = {
  ...pendant(true),
  85: ['Ri', 'LT'], // C♯6: right thumb off, right index down
  86: ['LT'],
  87: ['Ri'],
  88: [], // E6: everything open
};

// ---------------------------------------------------------------- models

/** Each model: written range, registers (by written pitch), where the
 *  guide-tone line sits (written [low, high, start near]), the default
 *  fingering note, its diagram and chart. */
export const OC_MODELS = [
  {
    id: '12', name: '12-hole', tip: 'Transverse, 12 holes (with sub-holes): the Ocarina of Time kind. A to F',
    range: { low: 69, high: 89 }, line: [72, 88, 80], fingerAt: 76,
    registers: [
      { id: 'low', name: 'Right hand', tip: 'Right hand: A to G, sub-holes below C', from: 69 },
      { id: 'mid', name: 'Left hand', tip: 'Left hand: lift the fingers, G♯ to C', from: 80 },
      { id: 'high', name: 'Thumbs', tip: 'Thumbs: lift the thumbs, C♯ to F', from: 85 },
    ],
    diagram: TRANSVERSE, chart: TWELVE, alts: E6_ALT,
  },
  {
    id: '10', name: '10-hole', tip: 'Transverse, 10 holes (no sub-holes). C to F',
    range: { low: 72, high: 89 }, line: [72, 88, 80], fingerAt: 76,
    registers: [
      { id: 'low', name: 'Right hand', tip: 'Right hand: C to G', from: 72 },
      { id: 'mid', name: 'Left hand', tip: 'Left hand: lift the fingers, G♯ to C', from: 80 },
      { id: 'high', name: 'Thumbs', tip: 'Thumbs: lift the thumbs, C♯ to F', from: 85 },
    ],
    diagram: without(TRANSVERSE, 'Lsub', 'Rsub'), chart: TEN, alts: E6_ALT,
  },
  {
    id: '6', name: '6-hole pendant', tip: 'Pendant, 4 finger holes and 2 thumb holes. C to E',
    range: { low: 72, high: 88 }, line: [72, 86, 79], fingerAt: 76,
    registers: [
      { id: 'low', name: 'Fingers', tip: 'Fingers: C to C, thumbs down', from: 72 },
      { id: 'high', name: 'Thumbs', tip: 'Thumbs: lift the thumbs, C♯ to E', from: 85 },
    ],
    diagram: PENDANT, chart: SIX, alts: {},
  },
  {
    id: '4', name: '4-hole pendant', tip: 'English pendant, 4 finger holes, no thumb holes. C to C',
    range: { low: 72, high: 84 }, line: [72, 84, 78], fingerAt: 76,
    registers: [{ id: 'low', name: 'Fingers', tip: 'Fingers: C to C, one octave', from: 72 }],
    diagram: { ...without(PENDANT, 'LT', 'RT'), h: 108, caption: null }, chart: pendant(false), alts: {},
  },
];
export const ocModel = (id) => OC_MODELS.find((m) => m.id === id) ?? OC_MODELS[0];

/** The holes a model has, in drawing order, with names. */
export const holesOf = (model) => Object.keys(ocModel(model).diagram.holes).map((id) => ({ id, name: holeName(id) }));

/** Fingerings for a written MIDI note on a model: the standard one first,
 *  then alternates. `keys` = closed holes, `half` = half-covered holes. */
export function ocFingerings(written, model = '12') {
  const m = ocModel(model), main = m.chart[written];
  if (!main) return [];
  const f = Array.isArray(main) ? { keys: main, half: [] } : { keys: main.keys, half: main.half ?? [] };
  return [
    { name: 'Standard', keys: [...f.keys], half: [...f.half] },
    ...(m.alts[written] ?? []).map((a) => ({ name: a.name, tip: a.tip, keys: [...a.keys], half: [] })),
  ];
}

// Backward-compatible names for the 12-hole.
export const OC_DIAGRAM = TRANSVERSE;
export const OC_RANGE = OC_MODELS[0].range;
export const HOLES = holesOf('12');
