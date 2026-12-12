// Voice: the six classical voice types for the wind view. No fingerings;
// range, registers (around the passaggi) and the guide-tone line's range.
// Pure data (no DOM) so Node can test it.
//
// Ranges are the usual choral/classical ones (sounding pitch): soprano
// C4–C6, mezzo A3–A5, alto F3–F5, tenor C3–C5, baritone A2–A4, bass E2–E4.
// Passaggi (where the voice changes register) are approximate and differ
// per singer; the values follow the common textbook ones (Miller): first
// and second passaggio per voice type.

export const VOICES = {
  soprano: { low: 60, high: 84, passaggi: [64, 77] },  // E4, F5
  mezzo: { low: 57, high: 81, passaggi: [63, 76] },    // E♭4, E5
  alto: { low: 53, high: 77, passaggi: [62, 74] },     // D4, D5
  tenor: { low: 48, high: 72, passaggi: [62, 67] },    // D4, G4
  baritone: { low: 45, high: 69, passaggi: [59, 64] }, // B3, E4
  bass: { low: 40, high: 64, passaggi: [57, 62] },     // A3, D4
};

/** Family data for the wind view; `shift` = written above sounding (tenor
 *  reads treble clef an octave up). Registers by written pitch. */
export function voiceFamily(type, shift = 0) {
  const v = VOICES[type] ?? VOICES.soprano, [p1, p2] = v.passaggi;
  const high = v.low < 52 ? 'Head voice: above the second passaggio — narrow the vowels, don’t push' : 'Head voice: above the second passaggio — light, free, open throat';
  return {
    range: { low: v.low + shift, high: v.high + shift },
    registers: [
      { id: 'low', name: 'Chest', tip: 'Chest voice: around speaking pitch, full and warm', from: v.low + shift },
      { id: 'mid', name: 'Middle', tip: 'Middle voice: past the first passaggio — blend chest and head', from: p1 + shift },
      { id: 'high', name: 'Head', tip: high, from: p2 + shift },
    ],
    // Guide-tone line in the comfortable middle of the range.
    line: [v.low + 3 + shift, v.low + 15 + shift, v.low + 9 + shift],
    tonicFrom: v.low + shift,
    fingerAt: v.low + 7 + shift,
  };
}
