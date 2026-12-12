// Vibraphone and marimba in the piano view: four-mallet voicings.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MALLETS, MALLET_VOICINGS, MALLET_SPAN, voicingsFor, voiceLead, colorChord, malletNumbers } from '../ui/piano.js';
import { spellKey, modeById, buildChord } from '../ui/theory.js';

const ion = modeById('ionian');
const chords = (pc, toks) => { const k = spellKey(pc, ion); return { k, cs: toks.map(([t, color]) => buildChord(k, ion, t, { color })) }; };

test('ranges: vibraphone F3–F6, marimba A2–C7', () => {
  assert.deepEqual([MALLETS.vibes.lo, MALLETS.vibes.hi], [53, 89]);
  assert.deepEqual([MALLETS.marimba.lo, MALLETS.marimba.hi], [45, 96]);
});

test('every voicing: four mallets, two per hand, a 2nd to an octave per hand, hands apart', () => {
  for (const pc of [0, 3, 7, 10]) {
    const { k, cs } = chords(pc, [['I', 'triad'], ['ii', 'seventh'], ['V', 'seventh'], ['vi', 'triad'], ['IV', 'seventh']]);
    for (const ext of ['as', '9', '13']) for (const c of cs) for (const { id } of MALLET_VOICINGS) {
      const cc = colorChord(c, k, { ext });
      const vs = voicingsFor(cc, id);
      assert.ok(vs.length, `${cc.name} ${id}`);
      for (const v of vs) {
        const m = v.notes.map((n) => n.midi);
        assert.equal(m.length, 4);
        assert.deepEqual(v.notes.map((n) => n.hand), ['L', 'L', 'R', 'R']);
        for (const [a, b] of [[m[0], m[1]], [m[2], m[3]]]) assert.ok(b - a >= 2 && b - a <= MALLET_SPAN, `${cc.name} ${m}`);
        assert.ok(m[1] < m[2]);
        // Only the chord's own tones.
        for (const n of v.notes) assert.ok(cc.tones.some((t) => t.pc === n.pc), `${cc.name} ${n.pc}`);
      }
    }
  }
});

test('7th chords keep 3rd and 7th; a triad doubles a tone', () => {
  const { k, cs } = chords(0, [['V', 'seventh'], ['I', 'triad']]);
  const g7 = voicingsFor(colorChord(cs[0], k, {}), 'm-close')[0];
  assert.ok([11, 5].every((pc) => g7.notes.some((n) => n.pc === pc)));
  const c = voicingsFor(colorChord(cs[1], k, {}), 'm-close')[0];
  assert.equal(new Set(c.notes.map((n) => n.pc)).size, 3);
});

test('voice leading stays on the vibraphone’s bars; mallets numbered from the left', () => {
  const { k, cs } = chords(5, [['I', 'seventh'], ['vi', 'seventh'], ['ii', 'seventh'], ['V', 'seventh']]);
  const ccs = cs.map((c) => colorChord(c, k, { ext: '9' }));
  const vl = voiceLead(ccs, 'm-open', MALLETS.vibes);
  vl.picks.forEach((p, i) => {
    for (const n of vl.alts[i][p].notes) assert.ok(n.midi >= 53 && n.midi <= 89);
  });
  const v = vl.alts[0][vl.picks[0]];
  assert.deepEqual([...malletNumbers(v).values()], [1, 2, 3, 4]);
});
