import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PARTIALS, VALVE_STEPS, RANGE, BRASS_DIAGRAM, VALVES, brassFingerings, partialOf, sameValves } from '../ui/brass.js';
import { hornView, instrumentById, instrumentsOf, familyOf, soundsLine, guideLine, chordLayer } from '../ui/horn.js';
import { spellKey, modeById } from '../ui/theory.js';

const down = (keys) => keys.reduce((a, k) => a + VALVE_STEPS[k], 0);

test('every written note F♯3–C6 has a fingering', () => {
  for (let m = RANGE.low; m <= RANGE.high; m++) assert.ok(brassFingerings(m).length, `${m}`);
  assert.equal(brassFingerings(RANGE.low - 1).length, 0);
  assert.equal(brassFingerings(RANGE.high + 1).length, 0);
});

test('valve arithmetic: every fingering = an open partial lowered by its valves', () => {
  for (let m = RANGE.low; m <= RANGE.high; m++) {
    for (const f of brassFingerings(m)) {
      assert.ok(f.keys.every((k) => k in VALVE_STEPS), `${m}: ${f.keys}`);
      assert.ok(PARTIALS.includes(m + down(f.keys)), `${m} ${f.name} (${f.keys.join('+') || 'open'})`);
      assert.ok(partialOf(m, f.keys) !== null);
    }
  }
});

test('the standard chart: partials open, the usual beginner fingerings', () => {
  const std = (m) => brassFingerings(m)[0].keys.join('+') || '0';
  for (const m of [60, 67, 72, 76, 79, 84]) assert.equal(std(m), '0', `${m} open`);
  // Low F♯ and C♯ take all three valves; F is 1, B♭ is 1, B is 2.
  assert.equal(std(54), 'v1+v2+v3');
  assert.equal(std(61), 'v1+v2+v3');
  assert.equal(std(65), 'v1');
  assert.equal(std(70), 'v1');
  assert.equal(std(71), 'v2');
  // High B♭ is 1 on the C partial, not the flat 7th partial (open).
  assert.equal(std(82), 'v1');
  // Plain 3rd valve only as an alternate.
  for (let m = RANGE.low; m <= RANGE.high; m++) assert.notDeepEqual(brassFingerings(m)[0].keys, ['v3']);
  assert.ok(brassFingerings(54)[0].tip.includes('slide'));
});

test('same valves: open = the partials in range', () => {
  assert.deepEqual(sameValves(60), [60, 67, 72, 76, 79, 84]);
  assert.ok(sameValves(65).includes(70) && sameValves(65).includes(74));
});

test('diagram: three valves inside the box', () => {
  assert.deepEqual(Object.keys(BRASS_DIAGRAM.valves), VALVES.map((v) => v.id));
  for (const [x, y, r] of Object.values(BRASS_DIAGRAM.valves)) {
    assert.ok(x - r >= 0 && x + r <= BRASS_DIAGRAM.w && y - r >= 0 && y + r + 5 <= BRASS_DIAGRAM.h);
  }
});

test('brass instruments: transposition and range in the view', () => {
  const ids = instrumentsOf('brass').map((i) => i.id);
  assert.ok(['tpt', 'tpt-c', 'cornet', 'flugel', 'althorn', 'baritone'].every((id) => ids.includes(id)));
  assert.equal(soundsLine(instrumentById('tpt')), 'sounds a major 2nd lower than written');
  // B♭ trumpet in concert B♭: written C major, F♯3–C6.
  const v = hornView({ instrumentId: 'tpt', pitch: 'written', rootPc: 10, modeId: 'ionian' });
  assert.equal(v.key.name, 'C');
  assert.equal(v.cells[0].midi, 54);
  assert.equal(v.cells.at(-1).midi, 84);
  assert.equal(v.cells[0].sound, 52);
  assert.equal(v.cells.find((c) => c.midi === 60).register, 'mid');
  assert.equal(v.cells.find((c) => c.midi === 72).register, 'high');
  // Alto horn in E♭: concert E♭ = written C. Baritone (treble) sounds a 9th lower.
  assert.equal(hornView({ instrumentId: 'althorn', pitch: 'written', rootPc: 3, modeId: 'ionian' }).key.name, 'C');
  assert.equal(hornView({ instrumentId: 'baritone', pitch: 'written', rootPc: 0, modeId: 'ionian' }).cells[0].sound, 40);
});

test('guide-tone line stays in the brass range', () => {
  const inst = instrumentById('tpt'), mode = modeById('ionian');
  for (let pc = 0; pc < 12; pc++) {
    const key = spellKey(pc, mode);
    const v = hornView({ instrumentId: 'tpt', pitch: 'written', rootPc: pc, modeId: 'ionian' });
    const chords = [[0, 0, 'maj7'], [1, 2, 'min7'], [4, 7, 'dom7']]
      .map(([l, s, quality]) => ({ letter: (key.letter + l) % 7, pc: (pc + s) % 12, quality, source: null }));
    for (const n of guideLine(chords.map((c) => chordLayer(c, key, v.key)), inst, 'written')) {
      assert.ok(n.midi >= 54 && n.midi <= 84, `${pc}: ${n.midi}`);
    }
  }
});

// ------------------------------------------------- 4 valves, bass clef
import { VALVE_STEPS4, VALVES4, PARTIALS4, RANGE4, BRASS4_DIAGRAM, bass4Fingerings, partialOf4, sameValves4, bass4Family } from '../ui/brass.js';

test('4-valve chart: every note in range is a partial lowered by its valves', () => {
  assert.deepEqual(PARTIALS4, [46, 53, 58, 62, 65, 68, 70]);
  assert.equal(VALVE_STEPS4.v4, 5);
  for (let m = RANGE4.low; m <= RANGE4.high; m++) {
    const fs = bass4Fingerings(m);
    assert.ok(fs.length, `${m}`);
    for (const f of fs) assert.ok(partialOf4(m, f.keys) !== null, `${m} ${f.name}`);
  }
  assert.equal(bass4Fingerings(RANGE4.low - 1).length, 0);
  assert.equal(bass4Fingerings(RANGE4.high + 1).length, 0);
});

test('4-valve chart: the 4th valve replaces 1+3 and 1+2+3; below E2 only with it', () => {
  const std = (m) => bass4Fingerings(m)[0].keys.join('+');
  assert.equal(std(48), 'v4');          // C3
  assert.equal(std(47), 'v2+v4');       // B2
  assert.equal(std(41), 'v4');          // F2
  assert.equal(std(40), 'v2+v4');       // E2
  assert.equal(std(39), 'v1+v4');       // E♭2
  assert.equal(std(35), 'v1+v2+v3+v4'); // B1
  for (let m = RANGE4.low; m <= RANGE4.high; m++) {
    const k = std(m);
    assert.ok(k !== 'v1+v3' && k !== 'v1+v2+v3', `${m}: ${k}`);
    if (m < 40) assert.ok(k.includes('v4'), `${m}`);
  }
  // The 3-valve combination is offered as an alternate.
  assert.ok(bass4Fingerings(48).some((f) => f.keys.join('+') === 'v1+v3'));
  // Above the staff the chart matches the treble-clef baritone a 9th lower.
  for (let m = 49; m <= 70; m++) if (!bass4Fingerings(m)[0].keys.includes('v4')) {
    assert.deepEqual(bass4Fingerings(m)[0].keys, brassFingerings(m + 14)[0].keys, `${m}`);
  }
  assert.deepEqual(sameValves4(46), [46, 53, 58, 62, 65, 70]);
});

test('euphonium and tubas: bass clef at concert pitch, tubas a 5th / an octave lower', () => {
  const eu = instrumentById('euph'), eb = instrumentById('tuba-eb'), bb = instrumentById('tuba-bb');
  for (const i of [eu, eb, bb]) {
    assert.equal(i.family, 'brass');
    assert.equal(i.shift, 0);
    assert.ok(i.bassClef && i.valves4);
    const f = familyOf(i);
    assert.deepEqual(f.range, bass4Family(i.drop).range);
    for (let m = f.range.low; m <= f.range.high; m++) assert.ok(bass4Fingerings(m + i.drop).length, `${i.id} ${m}`);
  }
  assert.deepEqual(familyOf(bb).range, { low: 23, high: 58 }); // B0 – B♭3
  assert.deepEqual(familyOf(eb).range, { low: 28, high: 63 }); // E1 – E♭4
  // BB♭ tuba open = B♭1, E♭ tuba open = E♭2 (the euphonium's B♭2 fingering).
  assert.deepEqual(bass4Fingerings(34 + bb.drop)[0].keys, []);
  assert.deepEqual(bass4Fingerings(39 + eb.drop)[0].keys, []);
});

test('4-valve diagram: valves inside the box, apart', () => {
  assert.deepEqual(Object.keys(BRASS4_DIAGRAM.valves), VALVES4.map((v) => v.id));
  const vs = Object.values(BRASS4_DIAGRAM.valves);
  for (const [x, y, r] of vs) assert.ok(x - r >= 0 && x + r <= BRASS4_DIAGRAM.w && y - r >= 0 && y + r + 5 <= BRASS4_DIAGRAM.h);
  for (let i = 1; i < vs.length; i++) assert.ok(vs[i][0] - vs[i - 1][0] > vs[i][2] * 2);
});

// ------------------------------------------------------------ French horn
import { hornFingerings, hornPartials, hornSameValves, HORN_RANGE, HORN_SWITCH, HORN_DIAGRAM, VALVE_T, valveChart } from '../ui/brass.js';

const hk = (m, dbl = false) => hornFingerings(m, dbl)[0].keys.join('+') || '0';
const STEPS = { v1: 2, v2: 1, v3: 3, vT: 0 };

test('horn partials: F side from written C2, B♭ side a 4th higher; Eddins intonation', () => {
  const f = hornPartials('F'), b = hornPartials('B');
  assert.deepEqual(f.slice(0, 7).map((p) => p.m), [48, 55, 60, 64, 67, 70, 72]);
  assert.deepEqual(b.map((p) => p.m), f.map((p) => p.m + 5));
  assert.deepEqual(f.filter((p) => !p.good).map((p) => p.n), [5, 7, 10, 11, 13, 14, 15]);
});

test('horn: every fingering is a partial lowered by its valves', () => {
  for (const dbl of [false, true]) for (let m = HORN_RANGE.low; m <= HORN_RANGE.high; m++) {
    const fs = hornFingerings(m, dbl);
    assert.ok(fs.length, `${m}`);
    for (const f of fs) {
      const side = f.keys.includes('vT') ? 'B' : 'F';
      const down = f.keys.reduce((a, k) => a + STEPS[k], 0);
      assert.ok(hornPartials(side).some((p) => p.m === m + down), `${dbl} ${m} ${f.name}`);
      assert.equal(f.partial, m + down);
    }
    // The standard fingering is on an in-tune partial.
    const s = fs[0], side = s.keys.includes('vT') ? 'B' : 'F';
    assert.ok(hornPartials(side).find((p) => p.m === s.partial).good, `${m}`);
  }
  assert.equal(hornFingerings(HORN_RANGE.low - 1).length, 0);
});

test('single F horn: the familiar chart', () => {
  const scale = [60, 62, 64, 65, 67, 69, 71, 72].map((m) => hk(m));
  assert.deepEqual(scale, ['0', 'v1+v3', 'v1+v2', 'v1', '0', 'v1+v2', 'v2', '0']); // C D E F G A B C
  assert.equal(hk(55), '0');           // G3 open (3rd partial)
  assert.equal(hk(61), 'v1+v2+v3');    // C♯4
  assert.equal(hk(70), 'v1');          // B♭4: not the flat 7th partial
  assert.ok(hornFingerings(64).some((f) => f.keys.length === 0)); // E4 open offered (5th partial, flat)
  for (let m = HORN_RANGE.low; m <= HORN_RANGE.high; m++) assert.ok(!hk(m).includes('vT'));
});

test('double horn: F side up to G4, B♭ side (thumb) from A♭4', () => {
  assert.equal(HORN_SWITCH, 68);
  for (let m = HORN_RANGE.low; m <= HORN_RANGE.high; m++) {
    assert.equal(hk(m, true).includes('vT'), m >= HORN_SWITCH, `${m}`);
    if (m < HORN_SWITCH) assert.equal(hk(m, true), hk(m), `${m}`);
  }
  const upper = [68, 69, 70, 71, 72].map((m) => hk(m, true));
  assert.deepEqual(upper, ['vT+v2+v3', 'vT+v1+v2', 'vT+v1', 'vT+v2', 'vT']); // A♭ A B♭ B C
  assert.equal(hk(77, true), 'vT');    // F5 open on B♭ (8th partial)
  assert.equal(hk(79, true), 'vT');    // G5
  // The other side is the first alternate.
  assert.ok(!hornFingerings(72, true)[1].keys.includes('vT'));
  assert.ok(hornSameValves(72, true).includes(77));
});

test('valveChart picks the chart per instrument; horn diagram has the thumb valve', () => {
  assert.equal(valveChart(instrumentById('horn')).diagram, HORN_DIAGRAM);
  assert.deepEqual(Object.keys(HORN_DIAGRAM.valves), [VALVE_T.id, 'v1', 'v2', 'v3']);
  assert.deepEqual(valveChart(instrumentById('tpt')).fingerings(60), brassFingerings(60));
  assert.deepEqual(valveChart(instrumentById('tuba-bb')).fingerings(36), bass4Fingerings(48));
  for (const id of ['horn', 'horn-f']) {
    const i = instrumentById(id);
    assert.equal(i.shift, 7);
    const r = familyOf(i).range;
    for (let m = r.low; m <= r.high; m++) assert.ok(valveChart(i).fingerings(m).length, `${id} ${m}`);
  }
});
