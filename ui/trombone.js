// Tenor trombone: slide positions by CONCERT pitch. Pure data and functions
// (no DOM) so Node can test it.
//
// Source: Wikipedia's Trombone article (Technique: slide positions and
// partials): seven positions, each a semitone lower on the same partial;
// partials in first position B♭2 F3 B♭3 D4 F4 A♭4 (the 7th, about 31 cents
// flat) B♭4 C5; F4 can be played in 1st, 4th or 6th position. Every note is
// a partial lowered by its position, so the chart is computed and the
// common choice (the shortest position) is the standard one, except A♭4,
// which is taught in 3rd: the flat 7th partial in 1st is the alternate.

/** First-position partials, concert MIDI (2nd to 9th; the pedal left out). */
export const PARTIALS = [46, 53, 58, 62, 65, 68, 70, 72];
const SEVENTH = 68;
export const POSITIONS = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ id: `p${n}`, n, name: `${n}${['st', 'nd', 'rd'][n - 1] ?? 'th'} position` }));
export const RANGE = { low: 40, high: 72 }; // E2 – C5, concert

/** Side view: the slide drawn out to the position, numbered stops. */
export const SLIDE_DIAGRAM = {
  w: 200, h: 84,
  x: (n) => 34 + (n - 1) * 25, // stop n
  y: 36,
};

const ord = (n) => POSITIONS[n - 1].name;
const flatTip = 'On the 7th partial, which is flat: shorten the slide a little';

/** Slide options for a concert MIDI note: standard first, then alternates. */
export function tromboneFingerings(concert) {
  if (concert < RANGE.low || concert > RANGE.high) return [];
  const opts = PARTIALS.filter((p) => p >= concert && p - concert <= 6)
    .map((p) => ({ n: p - concert + 1, p }));
  // Standard: the shortest position, but not A♭4 on the flat 7th partial in 1st.
  opts.sort((a, b) => (a.p === SEVENTH && a.n === 1) - (b.p === SEVENTH && b.n === 1) || a.n - b.n);
  return opts.map(({ n, p }, i) => ({
    name: i ? ord(n) : 'Standard',
    keys: [`p${n}`],
    half: [],
    partial: p,
    tip: p === SEVENTH ? flatTip : i ? `${ord(n)}, on a higher partial` : '',
  }));
}

/** Other notes in the same position (concert MIDI): the lips pick among them. */
export const samePosition = (concert, n) => PARTIALS.map((p) => p - (n - 1))
  .filter((m) => m !== concert && m >= RANGE.low && m <= RANGE.high);

/** Family data for the wind view; `shift` = written above concert. */
export function tromboneFamily(shift = 0) {
  return {
    range: { low: RANGE.low + shift, high: RANGE.high + shift },
    registers: [
      { id: 'low', name: 'Low', tip: 'Low: E to E, long positions, relaxed lips', from: 40 + shift },
      { id: 'mid', name: 'Middle', tip: 'Middle: F to F, where you start', from: 53 + shift },
      { id: 'high', name: 'High', tip: 'High: from F♯, short positions, faster air', from: 66 + shift },
    ],
    line: [48 + shift, 64 + shift, 55 + shift],
    tonicFrom: 46 + shift,
    fingerAt: 53 + shift,
  };
}
