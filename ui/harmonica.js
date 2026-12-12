// 10-hole diatonic harmonica, Richter tuning. Notes by WRITTEN pitch, as on
// a C harmonica (harmonica tab is the same for every key of harp, so other
// keys transpose like a horn). Pure data and functions (no DOM) so Node can
// test it.
//
// Source: Wikipedia, "Richter-tuned harmonica" (note layout and bends):
//   hole   1  2  3  4  5  6  7  8  9  10
//   blow   C4 E4 G4 C5 E5 G5 C6 E6 G6 C7
//   draw   D4 G4 B4 D5 F5 A5 B5 D6 F6 A6
// In each hole the higher of the two reeds bends down towards the lower one:
// draw bends on holes 1–6 (where draw is higher), blow bends on 7–10, one
// half step less than the gap (1: D♭; 2: F♯ F; 3: B♭ A A♭; 4: D♭; 6: A♭;
// 8: E♭; 9: F♯; 10: B B♭). Overblows (1 4 5 6) and overdraws (7 9 10) give
// the rest a half step above the lower reed: an advanced technique.
// Tab: "4" = blow, "-4" = draw, ' per half step bent, "o" overblow/overdraw.

export const BLOW = [60, 64, 67, 72, 76, 79, 84, 88, 91, 96];
export const DRAW = [62, 67, 71, 74, 77, 81, 83, 86, 89, 93];
export const HARP_RANGE = { low: 60, high: 96 };

/** Every way to play notes: { hole (1–10), dir: 'blow'|'draw', bend (half
 *  steps), over (overblow/overdraw), midi, tab, kind }. */
export const HARP_NOTES = (() => {
  const out = [];
  for (let i = 0; i < 10; i++) {
    const hole = i + 1, b = BLOW[i], d = DRAW[i];
    out.push({ hole, dir: 'blow', bend: 0, over: false, midi: b, tab: `${hole}`, kind: 'natural' });
    out.push({ hole, dir: 'draw', bend: 0, over: false, midi: d, tab: `-${hole}`, kind: 'natural' });
    // The higher reed bends to a half step above the lower one.
    const [hi, lo, dir] = d > b ? [d, b, 'draw'] : [b, d, 'blow'];
    for (let k = 1; hi - k > lo; k++) {
      out.push({ hole, dir, bend: k, over: false, midi: hi - k, tab: `${dir === 'draw' ? '-' : ''}${hole}${"'".repeat(k)}`, kind: 'bend' });
    }
    // Overblow / overdraw: the lower reed's note a half step above the higher one.
    const odir = dir === 'draw' ? 'blow' : 'draw';
    if (hole !== 2 && hole !== 3 && hole !== 8) {
      out.push({ hole, dir: odir, bend: 0, over: true, midi: hi + 1, tab: `${odir === 'draw' ? '-' : ''}${hole}o`, kind: 'over' });
    }
  }
  return out;
})();

const RANK = { natural: 0, bend: 1, over: 2 };
const KIND_TIP = {
  natural: '',
  bend: 'Bend: lower the pitch by shaping your mouth as if saying "ee-oo"',
  over: 'Overblow/overdraw: advanced, needs a well set-up harp',
};

/** Ways to play a written note, best first (natural, then bends, then
 *  overblows; a natural note on two holes: draw 2 first, as in cross harp). */
export function harpFingerings(written) {
  return HARP_NOTES.filter((n) => n.midi === written)
    .sort((a, b) => RANK[a.kind] - RANK[b.kind] || (a.dir === 'draw' ? -1 : 1))
    .map((n, i) => ({
      name: i ? n.tab : 'Standard',
      keys: [`h${n.hole}`, n.dir, ...(n.bend ? [`b${n.bend}`] : []), ...(n.over ? ['over'] : [])],
      half: [],
      tab: n.tab,
      tip: [`Hole ${n.hole} ${n.dir}${n.bend ? `, bent ${n.bend === 1 ? 'a half step' : `${n.bend} half steps`}` : ''}${n.over ? ` (over${n.dir})` : ''} · tab ${n.tab}`, KIND_TIP[n.kind]].filter(Boolean).join(' — '),
    }));
}

/** Harmonica position of a written key (circle of fifths from C): 1st =
 *  C (Ionian), 2nd = G (cross harp, Mixolydian), 3rd = D (Dorian) … */
export function harpPosition(writtenPc) {
  const n = (((writtenPc * 7) % 12) + 12) % 12 + 1;
  const names = { 1: 'straight harp', 2: 'cross harp', 3: 'slant harp' };
  return { n, label: `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'} position${names[n] ? ` (${names[n]})` : ''}` };
}

/** Front view: ten holes in the comb, blow (up) or draw (down) arrow over
 *  the played hole, bend ticks next to it. */
export const HARP_DIAGRAM = { w: 190, h: 90, x: (hole) => 14 + (hole - 1) * 18, y: 38 };

export const HARP_FAMILY = {
  range: HARP_RANGE,
  registers: [
    { id: 'low', name: 'Low', tip: 'Low: holes 1–3, the draw bends (blues)', from: 60 },
    { id: 'mid', name: 'Middle', tip: 'Middle: holes 4–6, the melody octave', from: 72 },
    { id: 'high', name: 'High', tip: 'High: holes 7–10, blow and draw swap, blow bends', from: 83 },
  ],
  line: [64, 79, 71],
  tonicFrom: 60,
  fingerAt: 67,
};
