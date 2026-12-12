// Valve brass (trumpet and friends): valve fingerings by WRITTEN pitch, the
// natural notes (partials) each valve combination gives, and the diagram.
// Pure data and functions (no DOM) so Node can test it.
//
// Every 3-valve instrument written in treble clef — B♭ and C trumpet,
// cornet, flugelhorn, E♭ alto (tenor) horn, B♭ baritone / euphonium in
// treble clef — shares one written chart: the instrument's open tube gives
// the partials written C4 G4 C5 E5 G5 (B♭5) C6, and the valves lower them:
// 2 = a half step, 1 = a whole step, 1+2 (or 3) = 3 half steps, 2+3 = 4,
// 1+3 = 5, 1+2+3 = 6. The chart is the standard beginner chart (the most
// common fingering per note); tests check every entry against that
// arithmetic.

/** Written MIDI of the partials of the open horn (2nd to 8th; the 7th,
 *  B♭5, is flat and is normally fingered 1 on the 8th instead). */
export const PARTIALS = [60, 67, 72, 76, 79, 82, 84];
/** Half steps each valve lowers the pitch. */
export const VALVE_STEPS = { v1: 2, v2: 1, v3: 3 };
export const VALVES = [
  { id: 'v1', name: '1st valve (index finger)' },
  { id: 'v2', name: '2nd valve (middle finger)' },
  { id: 'v3', name: '3rd valve (ring finger)' },
];

const O = [], V1 = ['v1'], V2 = ['v2'], V12 = ['v1', 'v2'], V23 = ['v2', 'v3'], V13 = ['v1', 'v3'], V123 = ['v1', 'v2', 'v3'];

/** Standard fingering per written MIDI, low F♯3 (54) to high C6 (84). */
const CHART = {
  54: V123, 55: V13, 56: V23, 57: V12, 58: V1, 59: V2,
  60: O, 61: V123, 62: V13, 63: V23, 64: V12, 65: V1, 66: V2,
  67: O, 68: V23, 69: V12, 70: V1, 71: V2,
  72: O, 73: V12, 74: V1, 75: V2,
  76: O, 77: V1, 78: V2,
  79: O, 80: V23, 81: V12, 82: V1, 83: V2,
  84: O,
};
/** Common alternates: 3rd valve alone for 1+2, and the 5th-partial notes
 *  fingered on the 6th partial (handy in fast passages). */
const ALTS = {
  57: [{ name: '3', tip: '3rd valve alone = 1+2 (a touch flat on most horns)', keys: ['v3'] }],
  64: [{ name: '3', tip: '3rd valve alone = 1+2', keys: ['v3'] }],
  69: [{ name: '3', tip: '3rd valve alone = 1+2', keys: ['v3'] }],
  74: [{ name: '1+3', tip: 'On the G partial: a little sharp, handy in fast passages', keys: V13 }],
  75: [{ name: '2+3', tip: 'On the G partial', keys: V23 }],
  76: [{ name: '1+2', tip: 'On the G partial: in tune on many horns, used in trills', keys: V12 }],
  81: [{ name: '3', tip: '3rd valve alone = 1+2', keys: ['v3'] }],
};
/** Notes that need a slide out: 1+3 and 1+2+3 run sharp. */
const SLIDE = { 54: '3rd valve slide out (it runs sharp)', 55: '3rd valve slide out a little', 61: '3rd valve slide out (it runs sharp)', 62: '1st or 3rd valve slide out a little' };

export const RANGE = { low: 54, high: 84 };
export const BRASS_FAMILY = {
  range: RANGE,
  registers: [
    { id: 'low', name: 'Low', tip: 'Low: below the staff, F♯ to B — relaxed lips, lots of air', from: 54 },
    { id: 'mid', name: 'Middle', tip: 'Middle: low C to B♭ in the staff — where you start', from: 60 },
    { id: 'high', name: 'High', tip: 'High: from C in the staff — faster air, firmer lips (no more pressure)', from: 72 },
  ],
  line: [60, 76, 67],
  tonicFrom: 60,
  fingerAt: 67,
};

/** Which partial (written MIDI of the open note) a fingering plays on. */
export function partialOf(written, keys) {
  const down = keys.reduce((a, k) => a + VALVE_STEPS[k], 0);
  return PARTIALS.find((p) => p - down === written) ?? null;
}

/** Fingerings for a written MIDI note: standard first, then alternates.
 *  `keys` = valves down; `tip` on the standard one when a slide is needed. */
export function brassFingerings(written) {
  const main = CHART[written];
  if (!main) return [];
  return [
    { name: 'Standard', keys: [...main], half: [], tip: SLIDE[written] ?? null },
    ...(ALTS[written] ?? []).map((a) => ({ name: a.name, tip: a.tip, keys: [...a.keys], half: [] })),
  ];
}

/** Written notes in range with the same standard valves (the lips pick
 *  among them). */
export const sameValves = (written) => {
  const k = (CHART[written] ?? []).join();
  return Object.keys(CHART).map(Number).filter((m) => CHART[m].join() === k);
};

/** Side view: lead pipe, valve block with three buttons, bell. */
export const BRASS_DIAGRAM = {
  w: 200, h: 110,
  body: 'M6 63 h74 v8 h-74 Z M78 38 h72 v50 h-72 Z M150 46 h18 C182 46 188 32 196 24 L196 100 C188 92 182 80 168 80 h-18 Z M86 88 C86 106 142 106 142 88 h-8 C134 98 94 98 94 88 Z',
  deco: 'M88 38 v50 M112 38 v50 M136 38 v50',
  valves: { v1: [94, 22, 10], v2: [118, 22, 10], v3: [142, 22, 10] },
  stems: [[94, 32, 38], [118, 32, 38], [142, 32, 38]],
};

// ------------------------------------------------- 4 valves, bass clef
//
// Euphonium and tuba parts in bass clef read at concert pitch. The B♭
// euphonium is the treble-clef baritone above, a 9th lower (B♭ open tube:
// partials B♭2 F3 B♭3 D4 F4 A♭4 B♭4), plus a 4th valve that lowers a
// perfect 4th (5 half steps). Standard practice on 4-valve horns: 4 instead
// of 1+3 and 2+4 instead of 1+2+3 (both in tune, the 3-valve combinations
// run sharp), and the 4th valve's combinations fill the gap below E2 down to
// B1. Non-compensating horns run sharp there; compensating horns fix it.
// Tubas use the same fingerings: BB♭ an octave lower, E♭ a 5th lower.

export const VALVE_STEPS4 = { ...VALVE_STEPS, v4: 5 };
export const VALVES4 = [...VALVES, { id: 'v4', name: '4th valve (a 4th lower: replaces 1+3)' }];
/** Concert MIDI of the B♭ euphonium's partials (2nd to 8th). */
export const PARTIALS4 = PARTIALS.map((p) => p - 14);
export const RANGE4 = { low: 35, high: 70 }; // B1 – B♭4 on euphonium

const V4 = ['v4'], V24 = ['v2', 'v4'];
const sharpTip = 'Runs sharp on a non-compensating horn: lip it down (compensating horns are in tune)';
const CHART4 = {}, ALTS4 = {}, TIPS4 = {};
for (const [w, keys] of Object.entries(CHART)) {
  const c = +w - 14, k = keys.join();
  const swap = k === 'v1,v3' ? V4 : k === 'v1,v2,v3' ? V24 : null;
  CHART4[c] = swap ?? keys;
  const alts = (ALTS[w] ?? []).map((a) => (a.keys.join() === 'v1,v3' ? { ...a, name: '4', keys: V4 } : a));
  if (swap) alts.unshift({ name: k === 'v1,v3' ? '1+3' : '1+2+3', tip: 'Without the 4th valve: runs sharp, use the slide or lip down', keys });
  if (alts.length) ALTS4[c] = alts;
}
// Below E2: only with the 4th valve, on the B♭2 partial.
Object.assign(CHART4, { 35: ['v1', 'v2', 'v3', 'v4'], 36: ['v1', 'v3', 'v4'], 37: ['v2', 'v3', 'v4'], 38: ['v1', 'v2', 'v4'], 39: ['v1', 'v4'] });
ALTS4[38] = [{ name: '3+4', tip: '3rd valve alone = 1+2', keys: ['v3', 'v4'] }];
for (const m of [35, 36, 37, 38]) TIPS4[m] = sharpTip;

/** Fingerings of a concert note on a B♭ euphonium (4 valves). Tubas: pass
 *  the note plus `drop` (BB♭ 12, E♭ 7). */
export function bass4Fingerings(concert) {
  const main = CHART4[concert];
  if (!main) return [];
  return [
    { name: 'Standard', keys: [...main], half: [], tip: TIPS4[concert] ?? null },
    ...(ALTS4[concert] ?? []).map((a) => ({ name: a.name, tip: a.tip, keys: [...a.keys], half: [] })),
  ];
}

export function partialOf4(concert, keys) {
  const down = keys.reduce((a, k) => a + VALVE_STEPS4[k], 0);
  return PARTIALS4.find((p) => p - down === concert) ?? null;
}

export const sameValves4 = (concert) => {
  const k = (CHART4[concert] ?? []).join();
  return Object.keys(CHART4).map(Number).filter((m) => CHART4[m].join() === k).sort((a, b) => a - b);
};

/** Range, registers etc. of a 4-valve bass-clef horn `drop` half steps
 *  below the euphonium (written = concert). */
const FLAT_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
export function bass4Family(drop = 0) {
  const open = FLAT_NAMES[(46 - drop + 120) % 12], below = FLAT_NAMES[(45 - drop + 120) % 12];
  return {
    range: { low: RANGE4.low - drop, high: RANGE4.high - drop },
    registers: [
      { id: 'low', name: 'Low', tip: `Low: below the open ${open} — 4th valve, relaxed lips, lots of air`, from: 35 - drop },
      { id: 'mid', name: 'Middle', tip: `Middle: ${open} to ${below} — where you start`, from: 46 - drop },
      { id: 'high', name: 'High', tip: `High: from ${open} — faster air, firmer lips (no more pressure)`, from: 58 - drop },
    ],
    line: [46 - drop, 62 - drop, 53 - drop],
    tonicFrom: 46 - drop,
    fingerAt: 53 - drop,
  };
}

/** Side view with four valves in line. */
export const BRASS4_DIAGRAM = {
  w: 200, h: 110,
  body: 'M6 63 h66 v8 h-66 Z M70 38 h88 v50 h-88 Z M158 46 h12 C182 46 188 32 196 24 L196 100 C188 92 182 80 170 80 h-12 Z M86 88 C86 106 142 106 142 88 h-8 C134 98 94 98 94 88 Z',
  deco: 'M92 38 v50 M114 38 v50 M136 38 v50',
  valves: { v1: [81, 22, 9], v2: [103, 22, 9], v3: [125, 22, 9], v4: [147, 22, 9] },
  stems: [[81, 31, 38], [103, 31, 38], [125, 31, 38], [147, 31, 38]],
};

// ------------------------------------------------------------ French horn
//
// Horn in F, written a 5th above concert. The single F horn's open tube has
// its fundamental at written C2; the double horn's thumb valve (T) switches
// to a B♭ horn a 4th higher (fundamental written F2). Both use the upper
// partials, close together, so most notes could be played on several; the
// usual choice is the nearest partial ABOVE the note that is in tune,
// lowered by the valves. Cents per harmonic from Eddins' "Double Horn
// Fingerings, Harmonic Series, Intonation" chart: 5th and 10th -14, 7th and
// 14th -31, 11th -49, 13th +41, 15th -12 (left out: more than 10 cents off,
// offered only as alternates). Gives the familiar F horn chart (D4 1+3, E4
// 1+2, F4 1, G4 0). Double horn: F side up to G4, B♭ side from A♭4
// (colindorman.com: players switch around second-space A♭).

export const HORN_CENTS = { 5: -14, 7: -31, 9: 4, 10: -14, 11: -49, 13: 41, 14: -31, 15: -12 };
export const VALVE_T = { id: 'vT', name: 'Thumb valve (B♭ side)', label: 'T' };
export const HORN_RANGE = { low: 54, high: 84 };
export const HORN_SWITCH = 68; // A♭4: B♭ side from here (double horn)
const HORN_FUND = { F: 36, B: 41 };
const COMBOS = [[], ['v2'], ['v1'], ['v1', 'v2'], ['v2', 'v3'], ['v1', 'v3'], ['v1', 'v2', 'v3']]; // by half steps lowered

/** Partials (2nd to 16th) of a side: { n, m (written MIDI), cents, good }. */
export function hornPartials(side) {
  return Array.from({ length: 15 }, (_, i) => {
    const n = i + 2, exact = 12 * Math.log2(n), m = HORN_FUND[side] + Math.round(exact);
    const cents = HORN_CENTS[n] ?? Math.round((exact - Math.round(exact)) * 100);
    return { n, m, cents, good: Math.abs(cents) <= 10 };
  });
}
const ord = (n) => `${n}${n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
const sideKeys = (side, valves) => (side === 'B' ? ['vT', ...valves] : [...valves]);

/** Every way to play a written note on one side, best first: in-tune
 *  partials before out-of-tune ones, then fewest half steps lowered. */
function hornOptions(written, side) {
  return hornPartials(side).filter((p) => p.m >= written && p.m - written <= 6)
    .map((p) => ({ p, down: p.m - written }))
    .sort((a, b) => (b.p.good - a.p.good) || a.down - b.down)
    .map(({ p, down }) => ({ keys: sideKeys(side, COMBOS[down]), partial: p.m, n: p.n, good: p.good, cents: p.cents, side }));
}

/** Fingerings for a written note: `double` = F/B♭ double horn. */
export function hornFingerings(written, double = false) {
  if (written < HORN_RANGE.low || written > HORN_RANGE.high) return [];
  const side = double && written >= HORN_SWITCH ? 'B' : 'F';
  const own = hornOptions(written, side), other = double ? hornOptions(written, side === 'F' ? 'B' : 'F') : [];
  const label = (o) => `${o.side === 'B' ? 'T' : ''}${o.keys.filter((k) => k !== 'vT').map((k) => k[1]).join('+') || (o.side === 'B' ? '' : '0')}` || 'T';
  const tipOf = (o) => `${o.side === 'B' ? 'B♭ side, ' : double ? 'F side, ' : ''}on the ${ord(o.n)} partial${o.good ? '' : ` (${o.cents > 0 ? '+' : ''}${o.cents} cents: lip it in)`}`;
  const [main, ...rest] = own;
  const alts = [...(other[0] ? [other[0]] : []), ...rest.filter((o) => o.good || rest.indexOf(o) === 0)].slice(0, 3);
  // 3rd valve alone for 1+2 (both lower 3 half steps).
  const v3 = main.keys.join() === sideKeys(side, ['v1', 'v2']).join() ? [{ ...main, keys: sideKeys(side, ['v3']), alt3: true }] : [];
  return [
    { name: 'Standard', keys: main.keys, half: [], partial: main.partial, tip: double ? `${side === 'B' ? 'B♭' : 'F'} side` : null },
    ...[...v3, ...alts].slice(0, 3).map((o) => ({ name: o.alt3 ? `${o.side === 'B' ? 'T' : ''}3` : label(o), keys: o.keys, half: [], partial: o.partial,
      tip: o.alt3 ? '3rd valve alone = 1+2' : tipOf(o) })),
  ];
}

/** Written notes with the same standard fingering (the lips pick). */
export const hornSameValves = (written, double = false) => {
  const k = hornFingerings(written, double)[0]?.keys.join();
  const out = [];
  for (let m = HORN_RANGE.low; m <= HORN_RANGE.high; m++) if (hornFingerings(m, double)[0].keys.join() === k) out.push(m);
  return out;
};

/** Double horn diagram: thumb valve left of the three finger valves. */
export const HORN_DIAGRAM = {
  ...BRASS4_DIAGRAM,
  valves: { vT: [81, 22, 9], v1: [103, 22, 9], v2: [125, 22, 9], v3: [147, 22, 9] },
};

/** The valve chart of a brass instrument from horn.js: fingerings by
 *  written MIDI, notes on the same valves, the partial a fingering plays
 *  on, and the diagram. */
export function valveChart(inst) {
  if (inst.horn) {
    const dbl = inst.horn === 'double';
    return {
      fingerings: (w) => hornFingerings(w, dbl),
      same: (w) => hornSameValves(w, dbl),
      partial: (w, keys) => hornFingerings(w, dbl).find((f) => f.keys.join() === keys.join())?.partial ?? null,
      diagram: dbl ? HORN_DIAGRAM : BRASS_DIAGRAM,
    };
  }
  if (inst.valves4) {
    const d = inst.drop ?? 0;
    return {
      fingerings: (w) => bass4Fingerings(w + d),
      same: (w) => sameValves4(w + d).map((m) => m - d),
      partial: (w, keys) => { const p = partialOf4(w + d, keys); return p === null ? null : p - d; },
      diagram: BRASS4_DIAGRAM,
    };
  }
  return { fingerings: brassFingerings, same: sameValves, partial: partialOf, diagram: BRASS_DIAGRAM };
}
