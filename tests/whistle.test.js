import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RANGE, WH_DIAGRAM, WH_HOLES, whistleFingerings } from '../ui/whistle.js';
import { hornView, instrumentById, instrumentsOf, familyOf, soundsLine } from '../ui/horn.js';

const ids = WH_HOLES.map((h) => h.id);
const std = (m) => whistleFingerings(m)[0];
const closed = (m) => std(m).keys;

test('every written note D4–C♯6 has a fingering of known holes', () => {
  for (let m = RANGE.low; m <= RANGE.high; m++) {
    const f = whistleFingerings(m);
    assert.ok(f.length, `${m}`);
    for (const a of f) for (const k of [...a.keys, ...a.half]) assert.ok(ids.includes(k), `${k} on ${m}`);
  }
  assert.equal(whistleFingerings(61).length, 0);
  assert.equal(whistleFingerings(86).length, 0);
});

test('the D major scale opens holes from the bottom, one at a time', () => {
  const scale = [62, 64, 66, 67, 69, 71, 73];
  scale.forEach((m, i) => {
    assert.deepEqual(closed(m), ids.slice(0, 6 - i), `${m}`);
    assert.equal(std(m).half.length, 0);
  });
});

test('C♮ is the cross-fingering ○●● ○○○ (Wikipedia chart), half-holed C♮ as the alternate', () => {
  assert.deepEqual(closed(72), ['L2', 'L3']);
  assert.deepEqual(whistleFingerings(72)[1].half, ['L1']);
});

test('other sharps and flats half-hole the next note up', () => {
  for (const [m, hole] of [[63, 'R3'], [65, 'R2'], [68, 'L3'], [70, 'L2']]) {
    assert.deepEqual(std(m).half, [hole], `${m}`);
    assert.ok(!closed(m).includes(hole));
  }
});

test('second octave: same fingerings, high D with the top hole open', () => {
  assert.deepEqual(closed(74), ['L2', 'L3', 'R1', 'R2', 'R3']);
  assert.deepEqual(whistleFingerings(74)[1].keys, ids);
  for (let m = 75; m <= RANGE.high; m++) assert.deepEqual(std(m), std(m - 12), `${m}`);
});

test('diagram holes sit apart, inside the box', () => {
  const hs = Object.entries(WH_DIAGRAM.holes);
  for (const [id, [x, y, r]] of hs) assert.ok(x - r >= 0 && x + r <= WH_DIAGRAM.w && y - r >= 0 && y + r <= WH_DIAGRAM.h, id);
  for (let i = 1; i < hs.length; i++) assert.ok(hs[i][1][1] - hs[i - 1][1][1] > hs[i][1][2] * 2 + 2);
});

test('whistles in the view: written an octave down (D), D-whistle notation on C', () => {
  assert.deepEqual(instrumentsOf('whistle').map((i) => i.id), ['wh-d', 'wh-c', 'wh-lowd']);
  // D whistle in concert D: written D major, D4–C♯6, sounding an octave up.
  const d = hornView({ instrumentId: 'wh-d', pitch: 'written', rootPc: 2, modeId: 'ionian' });
  assert.equal(d.key.name, 'D');
  assert.equal(d.cells[0].midi, 62);
  assert.equal(d.cells[0].sound, 74);
  assert.equal(d.cells.at(-1).midi, 85);
  assert.equal(d.cells.find((c) => c.midi === 74).register, 'high');
  // C whistle in concert C reads as D major (the D-whistle fingering).
  const c = hornView({ instrumentId: 'wh-c', pitch: 'written', rootPc: 0, modeId: 'ionian' });
  assert.equal(c.key.name, 'D');
  assert.equal(c.cells[0].sound, 72);
  assert.equal(soundsLine(instrumentById('wh-lowd')), 'sounds as written');
});
