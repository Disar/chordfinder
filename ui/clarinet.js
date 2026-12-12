// Boehm clarinet: keys, fingerings by WRITTEN pitch and the diagram. Pure
// data and functions (no DOM) so Node can test it.
//
// Source: the Woodwind Fingering Guide's basic Boehm clarinet charts
// (wfg.woodwind.org/clarinet, cl_bas_1–3: chalumeau, clarion, lower
// altissimo), kept in the site's text notation, "RT AG#12Eb3C# F F# E |
// 1234 12B3 F# G# E F": register key, thumb, then the left hand (side A and
// G♯ keys, fingers 1 2 3 with the E♭ sliver, pinky keys C♯ F F♯ E) and the
// right hand (side keys 1–4, fingers 1 2 3 with the B sliver, pinky keys
// F♯ G♯ E F). The first row per note is the chart's basic one.

export const CL_KEYS = [
  { id: 'Reg', name: 'Register key (left thumb)' },
  { id: 'Th', name: 'Thumb hole' },
  { id: 'A', name: 'A key (left index, rolled up)' },
  { id: 'Gs', name: 'Side G♯ key (left index)' },
  { id: 'L1', name: 'Left index' }, { id: 'L2', name: 'Left middle' },
  { id: 'LEb', name: 'E♭/B♭ sliver key (left)' },
  { id: 'L3', name: 'Left ring' },
  { id: 'Lcs', name: 'C♯/G♯ key (left pinky)' },
  { id: 'LE', name: 'E/B key (left pinky)' },
  { id: 'LFs', name: 'F♯/C♯ key (left pinky)' },
  { id: 'LF', name: 'F/C key (left pinky)' },
  { id: 'S1', name: 'Right side key 1 (trill)' }, { id: 'S2', name: 'Right side key 2 (trill)' },
  { id: 'S3', name: 'Right side key 3' }, { id: 'S4', name: 'Right side key 4 (E♭/B♭)' },
  { id: 'R1', name: 'Right index' }, { id: 'R2', name: 'Right middle' },
  { id: 'RB', name: 'B/F♯ sliver key (right)' },
  { id: 'R3', name: 'Right ring' },
  { id: 'RE', name: 'E/B key (right pinky)' }, { id: 'RF', name: 'F/C key (right pinky)' },
  { id: 'RFs', name: 'F♯/C♯ key (right pinky)' }, { id: 'RGs', name: 'G♯/D♯ key (right pinky)' },
];
export const CL_HOLES = CL_KEYS.map(({ id, name }) => ({ id, name }));

/** Front view, mouthpiece on top; fits the sax diagram box (100 × 240).
 *  Circles [cx, cy, r] for finger holes, rects [x, y, w, h] for keys. */
export const CL_DIAGRAM = {
  w: 100, h: 240,
  body: 'M40 16 h20 v214 h-20 Z M43 4 h14 v12 h-14 Z',
  deco: 'M40 120 h20', // the joint between upper and lower body
  holes: {
    Reg: [12, 44, 12, 6], Th: [24, 64, 6.5],
    A: [44, 22, 12, 6], Gs: [63, 34, 6, 12],
    L1: [50, 52, 7.5], L2: [50, 76, 7.5], LEb: [61, 85, 10, 5], L3: [50, 100, 7.5],
    Lcs: [16, 110, 14, 7], LE: [10, 121, 13, 7], LFs: [25, 121, 13, 7], LF: [16, 132, 14, 7],
    S1: [72, 124, 7, 11], S2: [72, 137, 7, 11], S3: [72, 150, 7, 11], S4: [72, 163, 7, 11],
    R1: [50, 146, 7.5], R2: [50, 170, 7.5], RB: [30, 180, 9, 5], R3: [50, 194, 7.5],
    RE: [60, 210, 12, 7], RF: [74, 210, 12, 7], RFs: [60, 220, 12, 7], RGs: [74, 220, 12, 7],
  },
  under: ['Reg', 'Th'],
  hands: [[86, 70, 'L'], [86, 196, 'R']],
  caption: [18, 82, 'thumb'],
};

/** WFG notation → key ids, e.g. "RT 123|123F" or "RT -23|1-B-G#". */
export function parseCl(text) {
  const [lh, rh = ''] = text.split('|');
  const keys = [];
  let l = lh.trim();
  const sp = l.indexOf(' ');
  if (sp >= 0) {
    const pre = l.slice(0, sp);
    if (pre.includes('R')) keys.push('Reg');
    if (pre.includes('T')) keys.push('Th');
    l = l.slice(sp + 1);
  }
  // Left: side keys, then three finger positions (E♭ sliver among them), then pinky keys.
  let pos = 0;
  while (l.length) {
    const m = l.match(/^(G#|Eb|C#|F#|A|F|E|[123]|-)/);
    if (!m) { l = l.slice(1); continue; }
    const t = m[1];
    if (t === '-' || /[123]/.test(t)) { if (t !== '-') keys.push(`L${t}`); pos++; }
    else if (t === 'Eb') keys.push('LEb');
    else if (pos === 0) keys.push({ 'G#': 'Gs', A: 'A' }[t]);
    else keys.push({ 'C#': 'Lcs', 'F#': 'LFs', F: 'LF', E: 'LE' }[t]);
    l = l.slice(t.length);
  }
  // Right: digits/dashes, the last three being the fingers (side keys come
  // before them, written as digits only); B sliver; pinky keys at the end.
  const tokens = rh.trim().match(/G#|F#|[FEB]|[1234]|-/g) ?? [];
  const slots = tokens.map((t, i) => (/[1234-]/.test(t) ? i : -1)).filter((i) => i >= 0);
  const fingers = new Set(slots.slice(-3));
  tokens.forEach((t, i) => {
    if (fingers.has(i)) { if (t !== '-') keys.push(`R${t}`); }
    else if (/[1234]/.test(t)) keys.push(`S${t}`);
    else if (t === 'B') keys.push('RB');
    else if (t !== '-') keys.push({ 'G#': 'RGs', 'F#': 'RFs', F: 'RF', E: 'RE' }[t]);
  });
  return keys;
}

const L_PINKY = 'Left pinky (to pair with a right-pinky note)';
const R_PINKY = 'Right pinky (to pair with a left-pinky note)';
/** Written E3 (52) to G6 (91): [standard, ...[name, text, tip]]. */
const CHART = {
  52: ['T 123E|123', ['Right pinky', 'T 123|123E', R_PINKY]],
  53: ['T 123|123F', ['Left pinky', 'T 123F|123', L_PINKY]],
  54: ['T 123F#|123', ['Right pinky', 'T 123|123F#', R_PINKY]],
  55: ['T 123|123'],
  56: ['T 123|123G#'],
  57: ['T 123|12-'],
  58: ['T 123|1--'],
  59: ['T 123|-2-'],
  60: ['T 123|---'],
  61: ['T 123C#|---'],
  62: ['T 12-|---'],
  63: ['T 12-|4---', ['Sliver', 'T 12Eb-|---', 'E♭ sliver key: for chromatic runs and trills']],
  64: ['T 1--|---'],
  65: ['T ---|---'],
  66: ['1--|---', ['Side keys', 'T ---|34---', 'Chromatic, next to F']],
  67: ['---|---'], // open G: nothing pressed
  68: ['G#---|---'],
  69: ['A---|---'],
  70: ['R A---|---'],
  71: ['RT 123E|123', ['Right pinky', 'RT 123|123E', R_PINKY]],
  72: ['RT 123|123F', ['Left pinky', 'RT 123F|123', L_PINKY]],
  73: ['RT 123F#|123', ['Right pinky', 'RT 123|123F#', R_PINKY]],
  74: ['RT 123|123'],
  75: ['RT 123|123G#'],
  76: ['RT 123|12-'],
  77: ['RT 123|1--'],
  78: ['RT 123|-2-', ['Sliver', 'RT 123|1-B-', 'B sliver key: chromatic, next to F']],
  79: ['RT 123|---'],
  80: ['RT 123C#|---', ['Fork', 'RT 12-|12-', 'With right-hand fingers down']],
  81: ['RT 12-|---'],
  82: ['RT 12-|4---', ['Sliver', 'RT 12Eb-|---', 'E♭ sliver key: chromatic and trills'], ['Fork', 'RT 1--|1--', 'Next to notes with right index down']],
  83: ['RT 1--|---'],
  84: ['RT ---|---'],
  85: ['RT -23|12-'],
  86: ['RT -23|1--G#'],
  87: ['RT -23|1-B-G#', ['Low', 'RT -23|--3G#', 'Next to lower clarion notes']],
  88: ['RT -23|---G#'],
  89: ['RT -23C#|---G#', ['Slur', 'RT 123C#|123', 'For slurs from lower notes and soft playing']],
  90: ['RT -2-|---G#', ['Side key', 'RT 12-|4---G#', 'Accurate pitch, good for wide skips']],
  91: ['RT -2-|12-G#', ['Slur', 'RT 1--|12-G#', 'For slurs from clarion notes']],
};

export const RANGE = { low: 52, high: 91 };
export const CL_FAMILY = {
  range: RANGE,
  registers: [
    { id: 'low', name: 'Chalumeau', tip: 'Chalumeau: low E to B♭ (G–B♭ = throat notes)', from: 52 },
    { id: 'mid', name: 'Clarion', tip: 'Clarion: register key, B to C (over the break)', from: 71 },
    { id: 'high', name: 'Altissimo', tip: 'Altissimo: from C♯, left index lifted', from: 85 },
  ],
  line: [60, 76, 67],
  tonicFrom: 60,
  fingerAt: 67,
};

/** Fingerings for a written MIDI note: standard first, then alternates. */
export function clarinetFingerings(written) {
  const row = CHART[written];
  if (!row) return [];
  const [main, ...alts] = row;
  return [
    { name: 'Standard', keys: parseCl(main), half: [] },
    ...alts.map(([name, text, tip]) => ({ name, tip, keys: parseCl(text), half: [] })),
  ];
}
