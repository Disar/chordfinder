// Boehm flute (and piccolo, alto flute): keys, fingerings by WRITTEN pitch
// and the diagram. Pure data and functions (no DOM) so Node can test it.
//
// Source: the Woodwind Fingering Guide's basic flute charts
// (wfg.woodwind.org/flute, fl_bas_1–3: first, second and third octave),
// read from the chart's text notation "B 123G#|Bb1D2D#3Eb C# C": thumb (B
// lever, or the B♭ thumb lever), left 1 2 3, G♯ key | right 1 2 3 with the
// trill keys between them, then the pinky keys. Low B (B-foot) left out:
// most student flutes have a C foot.

export const FL_KEYS = [
  { id: 'Th', name: 'Thumb: B lever' },
  { id: 'ThBb', name: 'Thumb: B♭ lever' },
  { id: 'L1', name: 'Left index (C)' }, { id: 'L2', name: 'Left middle (A)' }, { id: 'L3', name: 'Left ring (G)' },
  { id: 'Gs', name: 'G♯ key (left pinky)' },
  { id: 'BbTr', name: 'B♭ trill key (right index, side)' },
  { id: 'R1', name: 'Right index (F)' },
  { id: 'DTr', name: 'D trill key' },
  { id: 'R2', name: 'Right middle (E)' },
  { id: 'DsTr', name: 'D♯ trill key' },
  { id: 'R3', name: 'Right ring (D)' },
  { id: 'Eb', name: 'E♭ key (right pinky; held down for most notes)' },
  { id: 'Cs', name: 'Low C♯ key (right pinky, foot)' },
  { id: 'C', name: 'Low C key (right pinky, foot)' },
];
export const flKeyName = (id) => FL_KEYS.find((k) => k.id === id)?.name ?? id;

/** Side view, head joint left. Circles [cx, cy, r] for the main keys,
 *  rects [x, y, w, h] for levers, trill and pinky keys. Thumb keys sit
 *  under the tube (drawn dashed). */
export const FL_DIAGRAM = {
  w: 236, h: 96,
  body: 'M4 40 h226 v10 h-226 Z M14 36 h20 v18 h-20 Z',
  deco: 'M22 41 v8', // the embouchure hole
  holes: {
    ThBb: [52, 70, 12, 7], Th: [66, 70, 12, 7],
    L1: [66, 45, 8], L2: [88, 45, 8], L3: [110, 45, 8],
    Gs: [116, 58, 14, 7],
    BbTr: [130, 24, 9, 6], R1: [140, 45, 8], DTr: [150, 24, 9, 6],
    R2: [162, 45, 8], DsTr: [172, 24, 9, 6], R3: [184, 45, 8],
    Eb: [192, 60, 16, 7], Cs: [204, 72, 14, 7], C: [220, 60, 12, 7],
  },
  under: ['Th', 'ThBb'],
  hands: [[88, 16, 'L'], [162, 12, 'R']],
  caption: [59, 90, 'thumb'],
};
export const FL_HOLES = FL_KEYS.map(({ id, name }) => ({ id, name }));

/** "T 123G#|1--Eb" → key ids. T/B = B thumb lever, Bb (before the left
 *  hand) = B♭ thumb lever; in the right hand Bb / D / D# are trill keys. */
export function parseWfg(text) {
  const [lh, rh = ''] = text.split('|');
  const keys = [];
  let l = lh.trim();
  if (/^Bb\s/.test(l)) { keys.push('ThBb'); l = l.slice(3); }
  else if (/^[TB]\s/.test(l)) { keys.push('Th'); l = l.slice(2); }
  l = l.trim();
  [...l.slice(0, 3)].forEach((c, i) => { if (c !== '-') keys.push(`L${i + 1}`); });
  if (l.slice(3).includes('G#')) keys.push('Gs');
  // Right hand: digits / dashes in order 1 2 3, trill keys and pinky keys
  // named in between.
  let r = rh.trim(), finger = 1;
  while (r.length) {
    const m = r.match(/^(D#|Bb|Eb|C#|D|C|[123]|-)\s*/);
    if (!m) { r = r.slice(1); continue; }
    const t = m[1];
    if (t === '-' || /[123]/.test(t)) { if (t !== '-') keys.push(`R${finger}`); finger++; }
    else keys.push({ 'D#': 'DsTr', Bb: 'BbTr', D: 'DTr', Eb: 'Eb', 'C#': 'Cs', C: 'C' }[t]);
    r = r.slice(m[0].length);
  }
  return keys;
}

/** WFG basic chart, written C4 (60) to C7 (96), C foot. [standard,
 *  ...alternates as [name, text, tip]]. */
const CHART = {
  60: ['T 123|123C'], 61: ['T 123|123C#'], 62: ['T 123|123'], 63: ['T 123|123Eb'],
  64: ['T 123|12-Eb'], 65: ['T 123|1--Eb'],
  66: ['T 123|--3Eb', ['Trill', 'T 123|-2-Eb', 'For trills with E']],
  67: ['T 123|---Eb'], 68: ['T 123G#|---Eb'], 69: ['T 12-|---Eb'],
  70: ['T 1--|1--Eb', ['Thumb B♭', 'Bb 1--|---Eb', 'Thumb on the B♭ lever: for passages without B'], ['Trill key', 'T 1--|Bb---Eb', 'B♭ trill key: for trills with B']],
  71: ['B 1--|---Eb'], 72: ['1--|---Eb'], 73: ['---|---Eb'],
  74: ['T -23|123'], 75: ['T -23|123Eb'],
  76: ['T 123|12-Eb'], 77: ['T 123|1--Eb'],
  78: ['T 123|--3Eb', ['Trill', 'T 123|-2-Eb', 'For trills with E']],
  79: ['T 123|---Eb'], 80: ['T 123G#|---Eb'], 81: ['T 12-|---Eb'],
  82: ['T 1--|1--Eb', ['Thumb B♭', 'Bb 1--|---Eb', 'Thumb on the B♭ lever: for passages without B'], ['Trill key', 'T 1--|Bb---Eb', 'B♭ trill key: for trills with B']],
  83: ['B 1--|---Eb'], 84: ['1--|---Eb'], 85: ['---|---Eb'],
  86: ['T -23|---Eb'], 87: ['T 123G#|123Eb'], 88: ['T 12-|12-Eb'], 89: ['T 1-3|1--Eb'],
  90: ['B 1-3|--3Eb'], 91: ['123|---Eb'], 92: ['-23G#|---Eb'], 93: ['T -2-|1--Eb'],
  94: ['T ---|1D--'], 95: ['B 1-3|--D#-'], 96: ['123G#|1--'],
};

export const RANGE = { low: 60, high: 96 };
/** Range etc. of a flute; `low` = its lowest written note (piccolo: D4). */
export function fluteFamily(low = RANGE.low) {
  return {
    range: { low, high: RANGE.high },
    registers: [
      { id: 'low', name: 'Low', tip: 'Low: relaxed lips, slow warm air', from: low },
      { id: 'mid', name: 'Middle', tip: 'Middle: low fingerings, faster air (D, E♭ differ)', from: 74 },
      { id: 'high', name: 'High', tip: 'High: own fingerings, fast focused air', from: 86 },
    ],
    line: [67, 84, 74],
    tonicFrom: 62,
    fingerAt: 79,
  };
}

/** Fingerings for a written MIDI note: standard first, then alternates. */
export function fluteFingerings(written, low = RANGE.low) {
  const row = written >= low ? CHART[written] : null;
  if (!row) return [];
  const [main, ...alts] = row;
  return [
    { name: 'Standard', keys: parseWfg(main), half: [] },
    ...alts.map(([name, text, tip]) => ({ name, tip, keys: parseWfg(text), half: [] })),
  ];
}
