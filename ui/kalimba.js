// Kalimba (17-key, in C): which tine plays a note, the thumb, and the
// number tab. Pure data and functions (no DOM) so Node can test it.
//
// The standard 17-key layout (as sold, and in kalimba tab books): C major
// from C4 to E6, the lowest tine in the middle and the notes alternating
// left and right outward, so a scale goes thumb to thumb. Left to right:
// D6 B5 G5 E5 C5 A4 F4 D4 C4 E4 G4 B4 D5 F5 A5 C6 E6. Number tabs: scale
// degree 1–7 of C, one dot above per octave above the middle (C5 = 1̇, C6 = 1̈).
// Diatonic: other notes need a tine retuned (with a small hammer), so they
// get no fingering.

export const KAL_ORDER = [86, 83, 79, 76, 72, 69, 65, 62, 60, 64, 67, 71, 74, 77, 81, 84, 88];
export const KAL_RANGE = { low: 60, high: 88 };
const DEGREE = { 0: 1, 2: 2, 4: 3, 5: 4, 7: 5, 9: 6, 11: 7 };
const DOTS = ['', '̇', '̈'];

/** Number tab of a tine's note: "5", "3̇", "1̈". */
export const kalimbaTab = (midi) => `${DEGREE[midi % 12]}${DOTS[Math.floor((midi - 60) / 12)] ?? ''}`;

/** Tines left to right: { id, midi, x, len, side, tab }. */
export const KAL_TINES = KAL_ORDER.map((midi, i) => ({
  id: `t${i}`, midi, i,
  x: 13 + i * 10.25,
  len: 82 - Math.abs(i - 8) * 6, // the middle tine is the longest
  side: i < 8 ? 'L' : i > 8 ? 'R' : 'C',
  tab: kalimbaTab(midi),
}));

/** Board seen from the player: tines over a bridge, tab numbers under them. */
export const KAL_DIAGRAM = { w: 190, h: 118, bridge: 92, top: 4 };

/** The tine for a written (= sounding) note, as a one-item fingering list;
 *  [] when the note isn't on the kalimba. The middle C4 tine: either thumb. */
export function kalimbaFingerings(midi) {
  const t = KAL_TINES.find((x) => x.midi === midi);
  if (!t) return [];
  const thumb = t.side === 'L' ? 'Left thumb' : t.side === 'R' ? 'Right thumb' : 'Either thumb (middle tine)';
  return [{ name: 'Standard', keys: [t.id], half: [], tip: `${thumb} · tab ${t.tab}` }];
}

export const KAL_FAMILY = {
  range: KAL_RANGE,
  registers: [
    { id: 'low', name: 'Middle', tip: 'Middle tines: C4 to B4, no dot in the tab', from: 60 },
    { id: 'mid', name: 'Outer', tip: 'Outer tines: C5 to B5, one dot', from: 72 },
    { id: 'high', name: 'Edge', tip: 'Edge tines: C6 to E6, two dots', from: 84 },
  ],
  line: [62, 77, 67],
  tonicFrom: 60,
  fingerAt: 67,
};
