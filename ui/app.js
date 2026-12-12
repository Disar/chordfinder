import { MODES, MODIFIERS, MODE_ABBR, SPELLINGS, STYLES, mod, styleById, styleModes, suggest } from './theory.js';
import { buildTree, layout, rootOffset, rootPaths } from './graph.js';
import { playChord, playSequence, playNote, playNotes, playLine, playAlong, playStrum, stop, setLead } from './audio.js';
import { voiceSequence, progressionToMidi, midiFileName, melodyToMidi, notesToMidi, GM_GUITAR } from './midi.js';
import { SCALES, instrumentById, instrumentsOf, familyOf, soundsLine, hornView, formatNote, solfa, degreeLabel, chordLayer, chordSymbol, guideLine, octaveOf } from './horn.js';
import { keySignature, layoutStaff, STAFF } from './staff.js';
import { KEYS, DIAGRAM, fingeringsFor, LAYOUTS, layoutById } from './fingering.js';
import { OC_MODELS, ocModel, holesOf, ocFingerings } from './ocarina.js';
import { REC_MODELS, recModel, REC_DIAGRAM, REC_HOLES, recFingerings } from './recorder.js';
import { VALVES4, VALVE_T, valveChart } from './brass.js';
import { KAL_TINES, KAL_DIAGRAM, kalimbaFingerings } from './kalimba.js';
import { HARP_DIAGRAM, harpFingerings, harpPosition } from './harmonica.js';
import { WH_DIAGRAM, WH_HOLES, whistleFingerings } from './whistle.js';
import { FL_DIAGRAM, FL_HOLES, fluteFingerings } from './flute.js';
import { CL_DIAGRAM, CL_HOLES, clarinetFingerings } from './clarinet.js';
import { SLIDE_DIAGRAM, POSITIONS, tromboneFingerings, samePosition } from './trombone.js';
import { startMic, stopMic, micOn } from './mic.js';
import { freqOf } from './pitch.js';
import { STRUMS, strumById, styleStrum, customStrum, cleanSteps, cycleStep, resizeSteps, counts, strumProgression, strumNotes } from './strum.js';
import { initPiano, renderPiano as renderPianoView, stopPiano, pianoBusy, resetPiano, pianoKey, panelVoicings, panelComp, compMidiNotes, miniKeys, chordKeys, pianoComp, GM_PIANO } from './pianoview.js';
import { COMPS, styleComp } from './comp.js';
import { voicing, shapeText, baseFret, voicingMidi, alternates, voiceLead, scalePositions, shapeInPosition, shapePosition, positionTab, shapeTab, bassArpeggio, fingerNumber, FRETTED, frettedById, FRETS, INLAYS, fretboardView, scaleRun as fretRun, nearestString } from './guitar.js';

// Branch (lane) colours per theme; hex because graph strokes append an alpha.
const PALETTES = {
  dark: ['#ffb454', '#7c8cff', '#4cd99a', '#ff7a90', '#4cc3f5', '#c792ea', '#f5d76e',
    '#5fe0c8', '#ff9d5c', '#9ccc65', '#f78fb3', '#82aaff', '#e6a26a', '#b4a7ff', '#6fd3a0', '#ffcb6b'],
  light: ['#d47406', '#4a5bd8', '#13915a', '#d6405e', '#1a8ac2', '#9a4fd0', '#a88400',
    '#0f978a', '#d65d1c', '#5a981c', '#c94f86', '#3d6fd6', '#b0652a', '#7360d6', '#2a986a', '#bb8410'],
  pastel: ['#df7896', '#7d8be0', '#45ab86', '#e48a6a', '#4fa6d4', '#ab79d6', '#c49e36',
    '#3dada0', '#de9658', '#77ae52', '#d478b2', '#6e98de', '#c28458', '#9989e2', '#58b088', '#cfa044'],
  sepia: ['#b0602a', '#3f5ea8', '#4f7f2e', '#b8434f', '#2f78a8', '#84448f', '#9a7a12',
    '#2a8478', '#c0702a', '#6a8a1e', '#a84a78', '#4a6cb0', '#8e5a30', '#6a52a8', '#3a8a5a', '#a87e1a'],
  mint: ['#12957a', '#4a63d0', '#d24a63', '#d07a10', '#1f86b8', '#8a4ab8', '#a88a00',
    '#2b8a3e', '#d0602a', '#5d9420', '#c24f8c', '#3d74d0', '#a8682a', '#6e5fd0', '#1a8e9a', '#b8860e'],
};
// The other dark themes share the dark set; the accent leads.
PALETTES.midnight = ['#5ccfe6', ...PALETTES.dark.filter((c) => c !== '#4cc3f5')];
PALETTES.forest = ['#e8c26a', ...PALETTES.dark.filter((c) => c !== '#f5d76e')];
PALETTES.twilight = ['#f4a6c0', ...PALETTES.dark.filter((c) => c !== '#f78fb3')];
const laneColor = (lane) => { const p = PALETTES[state.theme] ?? PALETTES.dark; return p[lane % p.length]; };

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const STORE = 'chordfinder:state';
// Bump when a default changes, so the new default replaces the value that was
// only saved because it used to be the default.
const STATE_VERSION = 2;
const loadSaved = () => {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(STORE)) ?? {}; } catch { return {}; }
  if ((saved.v ?? 1) < 2) delete saved.compact; // v2: compact view became the default
  delete saved.midiMode; // setting from the removed virtual-file experiment
  delete saved.returnStyle; // picker hidden: always the R node (drop this line if the picker comes back)
  // The play panel's Names | Guitar toggle became Names | Guitar | Piano.
  if (saved.panel === undefined && 'guitar' in saved) saved.panel = saved.guitar ? 'guitar' : 'names';
  delete saved.guitar;
  // Practice modes were removed.
  for (const k of ['practice', 'drill', 'levels', 'gPractice', 'gDrill', 'gLevels', 'pPractice', 'pDrill', 'pLevels']) delete saved[k];
  try { localStorage.removeItem('chordfinder:quiz'); } catch { /* storage unavailable */ }
  return saved;
};
const state = Object.assign(
  { rootPc: 0, modeId: 'ionian', modifier: 'triad', color: 'triad', selected: 0, bpm: 96, zoom: 1,
    returnStyle: 'node', compact: true, borrowed: false, chordsOpen: true, settingsOpen: false,
    styleId: 'theory', length: 'phrase', panel: 'names', theme: 'dark', corners: 'round', countIn: true,
    // Sax view
    view: 'chords', lastInst: 'sax', instrument: 'alto', ocInstrument: 'oc-alto', ocModel: '12', recInstrument: 'rec-soprano', recModel: 'baroque', brInstrument: 'tpt', whInstrument: 'wh-d', flInstrument: 'flute', clInstrument: 'cl-bb', tbInstrument: 'tbn', vcInstrument: 'vc-soprano', kaInstrument: 'kalimba', hmInstrument: 'harp-c', pitch: 'written', hornScale: 'mode', names: 'letters', solfa: false, minorDo: 'do',
    bars: 1, guideLine: false, show: 'both', underNames: true, strip: true, fingerLayout: 'schematic',
    folded: {}, scaleSize: 1, fingerSize: 1, // collapsed sax boxes (scale / lead / finger); size steps 1–3
    // Guitar view
    fretInst: 'guitar', fretLabels: 'names', lefty: false, gVoice: 'easy', gPos: 0, strum: 'auto', customStrum: null, pStrum: true,
    // Piano view
    pianoSize: 61, pInst: 'piano', pMallet: 'm-close', pLabels: 'names', pHands: 'both', pOct: 1, pVoicing: 'close', pExt: 'as', pAltered: false,
    pReharm: [], comp: 'auto', pKeys: false, pEcho: true },
  loadSaved(),
  { v: STATE_VERSION },
);
const save = () => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { /* storage unavailable */ } };
// Set before the first render so a light theme doesn't flash dark.
document.documentElement.dataset.theme = state.theme;
document.documentElement.dataset.corners = state.corners;

let model = null; // { s: suggestion, tree, g: geometry }
let playing = false;
// Play panel playhead: the chord Play starts from (set by clicking a chord).
let playhead = 0;

/** The count-in toggle next to every Play / Play along button (shared). */
const metroButton = () => `<button class="metro${state.countIn ? ' on' : ''}" data-countin title="Count-in ${state.countIn ? 'on: four clicks, then play' : 'off: play at once'} (click to turn ${state.countIn ? 'off' : 'on'})" aria-pressed="${state.countIn}">
  <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="M5.6 1.5h4.8l3.1 13H2.5z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M8 12 11.8 4.2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><circle cx="10.3" cy="7.3" r="1.3" fill="currentColor"/><path d="M4 12h8" stroke="currentColor" stroke-width="1.2"/></svg>
</button>`;
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-countin]')) update({ countIn: !state.countIn });
});

/** Clickable areas over each bar of a progression staff (and its chord
 *  name): `data-bar` = chord index. Notes sit on top and keep their own click. */
const barHits = (g, y0, y1) => g.barBoxes.map((b, i) =>
  `<rect class="sbarhit" data-bar="${i}" x="${b.x + 1}" y="${y0}" width="${b.w - 2}" height="${y1 - y0}"><title>Hear ${esc(b.label ?? '')} · play from here</title></rect>`).join('');

// ------------------------------------------------------------ side panel

let pianoNames = null; // note-name style the root piano was last drawn with

/** Root piano, labelled in the chosen note-name style; redrawn only when that changes. */
function renderPiano() {
  if (pianoNames === state.names) return;
  pianoNames = state.names;
  const label = SPELLINGS.map((opts) => opts.map(([l, a]) => formatNote(l, a, state.names)));
  const whites = [0, 2, 4, 5, 7, 9, 11];
  const blacks = [[1, 0], [3, 1], [6, 3], [8, 4], [10, 5]]; // [pc, white index it sits after]
  const kw = 100 / 7;
  $('piano').innerHTML =
    whites.map((pc) => `<button class="white" data-pc="${pc}" title="${label[pc].join('/')}">${label[pc].join('/')}</button>`).join('') +
    blacks.map(([pc, i]) => `<button class="black" data-pc="${pc}" title="${label[pc].join('/')}"
      style="left:calc(${(i + 1) * kw}% - 12px)">${label[pc].join('<br>')}</button>`).join('');
}

function wirePiano() {
  $('piano').onclick = (e) => {
    const b = e.target.closest('[data-pc]');
    if (b) update({ rootPc: +b.dataset.pc });
  };
}

function renderStatic() {
  // Styles with a `group` (e.g. video game) go under their own heading.
  const opt = (s) => `<option value="${s.id}">${esc(s.name)}</option>`;
  const groups = [...new Set(STYLES.filter((s) => s.group).map((s) => s.group))];
  $('style').innerHTML = STYLES.filter((s) => !s.group).map(opt).join('')
    + groups.map((g) => `<optgroup label="${esc(g)}">${STYLES.filter((s) => s.group === g).map(opt).join('')}</optgroup>`).join('');
  $('style').onchange = (e) => update({ styleId: e.target.value });
  wirePiano();
  $('modes').innerHTML = MODES.map((m) =>
    `<button data-mode="${m.id}"><b>${m.name}${m.alias ? ` <span style="color:var(--faint);font-weight:400">(${m.alias})</span>` : ''}</b><small>${esc(m.feel)}</small></button>`).join('');
  $('modes').onclick = (e) => { const b = e.target.closest('[data-mode]'); if (b) update({ modeId: b.dataset.mode }); };
  $('modifiers').innerHTML = MODIFIERS.map((m) => `<button data-mod="${m.id}">${m.label}</button>`).join('');
  $('modifiers').onclick = (e) => { const b = e.target.closest('[data-mod]'); if (b) update({ modifier: b.dataset.mod }); };
  $('color').onclick = (e) => { const b = e.target.closest('[data-color]'); if (b) update({ color: b.dataset.color }); };
  $('returnStyle').onclick = (e) => { const b = e.target.closest('[data-ret]'); if (b) update({ returnStyle: b.dataset.ret }); };
  for (const [id, key] of [['settings', 'settingsOpen'], ['chordOpts', 'chordsOpen']]) {
    $(id).open = !!state[key];
    $(id).ontoggle = () => { state[key] = $(id).open; save(); };
  }
  $('borrowed').onclick = (e) => { const b = e.target.closest('[data-borrow]'); if (b) update({ borrowed: b.dataset.borrow === '1' }); };
  $('length').onclick = (e) => { const b = e.target.closest('[data-len]'); if (b) update({ length: b.dataset.len }); };
  $('density').onclick =(e) => { const b = e.target.closest('[data-compact]'); if (b) update({ compact: b.dataset.compact === '1' }); };
  $('theme').onchange = (e) => update({ theme: e.target.value });
  $('corners').onclick = (e) => { const b = e.target.closest('[data-corners]'); if (b) update({ corners: b.dataset.corners }); };
  wireViews();
  wireHorn();
  wireGuitar();
  initPiano({
    state, save, update, esc, seg, segClick, modeLabel, lent, chordTitle, wireMidiDrag, midiButton, renderDetail,
    model: () => model, selectedBranch, metroButton, barHits,
  });
}

// ------------------------------------------------------------ view switch

/** Instrument picker: [id, menu name, button name, state patch] by category.
 *  The views behind them: piano, guitar (guitar + bass), and the wind view
 *  (flute, clarinet, sax, recorder, tin whistle, ocarina, valve brass). Guitar, bass, ukulele and
 *  mandolin share the guitar view. */
const INST_GROUPS = [
  ['Keys', [['piano', 'Piano', 'Piano', { view: 'piano', pInst: 'piano' }], ['vibes', 'Vibraphone', 'Vibes', { view: 'piano', pInst: 'vibes' }], ['marimba', 'Marimba', 'Marimba', { view: 'piano', pInst: 'marimba' }], ['accordion', 'Accordion', 'Accordion', { view: 'piano', pInst: 'accordion' }], ['kalimba', 'Kalimba', 'Kalimba', { view: 'kalimba' }]]],
  ['Strings', [
    ['guitar', 'Guitar', 'Guitar', { view: 'guitar', fretInst: 'guitar' }],
    ['bass', 'Bass guitar', 'Bass', { view: 'guitar', fretInst: 'bass' }],
    ['ukulele', 'Ukulele', 'Ukulele', { view: 'guitar', fretInst: 'ukulele' }],
    ['ukulele-low', 'Ukulele (low G)', 'Uke low G', { view: 'guitar', fretInst: 'ukulele-low' }],
    ['mandolin', 'Mandolin', 'Mandolin', { view: 'guitar', fretInst: 'mandolin' }],
    ['banjo', 'Banjo', 'Banjo', { view: 'guitar', fretInst: 'banjo' }],
    ['violin', 'Violin', 'Violin', { view: 'guitar', fretInst: 'violin' }],
    ['viola', 'Viola', 'Viola', { view: 'guitar', fretInst: 'viola' }],
    ['cello', 'Cello', 'Cello', { view: 'guitar', fretInst: 'cello' }],
    ['dbass', 'Double bass', 'Double bass', { view: 'guitar', fretInst: 'dbass' }],
    ['seven', '7-string guitar', '7-string', { view: 'guitar', fretInst: 'seven' }],
    ['baritone', 'Baritone guitar', 'Baritone', { view: 'guitar', fretInst: 'baritone' }],
    ['bass5', '5-string bass', '5-string bass', { view: 'guitar', fretInst: 'bass5' }],
  ]],
  ['Woodwind', [
    ['flute', 'Flute', 'Flute', { view: 'flute' }],
    ['clarinet', 'Clarinet', 'Clarinet', { view: 'clarinet' }],
    ['sax', 'Saxophone', 'Sax', { view: 'sax' }],
    ['recorder', 'Recorder', 'Recorder', { view: 'recorder' }],
    ['whistle', 'Tin whistle', 'Whistle', { view: 'whistle' }],
    ['ocarina', 'Ocarina', 'Ocarina', { view: 'ocarina' }],
    ['harmonica', 'Harmonica (diatonic)', 'Harmonica', { view: 'harmonica' }],
  ]],
  // Trumpet, cornet, flugelhorn, alto horn, baritone: one valve chart.
  ['Voice', [['voice', 'Voice', 'Voice', { view: 'voice' }]]],
  ['Brass', [['brass', 'Valve brass (trumpet … tuba)', 'Brass', { view: 'brass' }], ['trombone', 'Trombone', 'Trombone', { view: 'trombone' }]]],
];
const INST_PICKS = INST_GROUPS.flatMap(([, list]) => list);
const instPick = (id) => INST_PICKS.find((p) => p[0] === id) ?? INST_PICKS.find((p) => p[0] === 'sax');
/** The picker entry the current view shows (null on the Chords page). */
const viewInst = () => (state.view === 'chords' ? null : state.view === 'guitar' ? state.fretInst : state.view === 'piano' ? state.pInst ?? 'piano' : state.view);
let instMenuOpen = false;

function renderViews() {
  const cur = viewInst(), last = instPick(state.lastInst);
  document.querySelector('#view [data-view="chords"]').classList.toggle('on', state.view === 'chords');
  $('instBtn').textContent = last[2];
  $('instBtn').classList.toggle('on', cur !== null);
  $('instMore').classList.toggle('on', cur !== null);
  $('instMore').setAttribute('aria-expanded', instMenuOpen);
  $('instMenu').hidden = !instMenuOpen;
  $('instMenu').innerHTML = INST_GROUPS.map(([group, list]) => `<div class="instgroup">${esc(group)}</div>`
    + list.map(([id, name]) => `<button data-pick="${id}" class="${id === cur ? 'on' : ''}">${esc(name)}</button>`).join('')).join('');
}

function wireViews() {
  const pick = (id) => { instMenuOpen = false; const p = instPick(id); update({ ...p[3], lastInst: p[0] }); };
  $('view').onclick = (e) => {
    const btn = e.target.closest('button'); // not closest('[data-view]'): <body> carries data-view too
    if (!btn) return;
    if (btn.dataset.view === 'chords') { instMenuOpen = false; update({ view: 'chords' }); }
    else if (btn.id === 'instBtn') pick(state.lastInst);
    else if (btn.id === 'instMore') { instMenuOpen = !instMenuOpen; renderViews(); }
  };
  $('instMenu').onclick = (e) => { const b = e.target.closest('[data-pick]'); if (b) pick(b.dataset.pick); };
  const close = () => { if (instMenuOpen) { instMenuOpen = false; renderViews(); } };
  document.addEventListener('mousedown', (e) => { if (!e.target.closest('.viewwrap')) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
}

function markActive() {
  renderPiano();
  document.querySelectorAll('#piano [data-pc]').forEach((b) => b.classList.toggle('on', +b.dataset.pc === state.rootPc));
  const style = styleById(state.styleId), usable = styleModes(style);
  $('style').value = style.id;
  $('styleBlurb').textContent = style.blurb;
  document.querySelectorAll('#modes [data-mode]').forEach((b) => {
    b.classList.toggle('on', b.dataset.mode === state.modeId);
    // Modes the style has no progressions for are dimmed and can't be picked
    // (the sax and guitar views only need the scale, so every mode is open there).
    const na = state.view === 'chords' && !usable.includes(b.dataset.mode);
    b.disabled = na;
    b.classList.toggle('na', na);
    b.title = na ? `Not used in the ${style.name} style` : '';
  });
  document.querySelectorAll('#length [data-len]').forEach((b) => b.classList.toggle('on', b.dataset.len === state.length));
  document.querySelectorAll('#modifiers [data-mod]').forEach((b) => b.classList.toggle('on', b.dataset.mod === state.modifier));
  document.querySelectorAll('#color [data-color]').forEach((b) => b.classList.toggle('on', b.dataset.color === state.color));
  document.querySelectorAll('#returnStyle [data-ret]').forEach((b) => b.classList.toggle('on', b.dataset.ret === state.returnStyle));
  document.querySelectorAll('#borrowed [data-borrow]').forEach((b) => b.classList.toggle('on', (b.dataset.borrow === '1') === state.borrowed));
  document.querySelectorAll('#density [data-compact]').forEach((b) => b.classList.toggle('on', (b.dataset.compact === '1') === state.compact));
  renderViews();
  $('theme').value = state.theme in PALETTES ? state.theme : 'dark';
  document.querySelectorAll('#corners [data-corners]').forEach((b) => b.classList.toggle('on', b.dataset.corners === state.corners));
  applyTheme();
}

/** Puts the theme and corner style on <html> and paints the native title bar to match. */
let appliedTheme = '';
function applyTheme() {
  const root = document.documentElement;
  root.dataset.theme = state.theme;
  root.dataset.corners = state.corners;
  if (appliedTheme === state.theme) return;
  appliedTheme = state.theme;
  const css = getComputedStyle(root), v = (k) => css.getPropertyValue(k).trim();
  window.__TAURI__?.core.invoke('set_titlebar', { caption: v('--surface'), text: v('--text'), border: v('--border') })
    .catch((e) => console.error(e));
}

function renderScale(s) {
  $('scale').innerHTML = s.scale.map((c, i) =>
    `<button data-deg="${i}" title="${esc(c.notes.join(' '))}"><span class="r">${esc(c.roman)}</span><span class="n">${esc(c.name)}</span></button>`).join('');
  $('scale').onclick = (e) => { const b = e.target.closest('[data-deg]'); if (b) sound(s.scale[+b.dataset.deg]); };
}

// ------------------------------------------------------------ graph

function renderGraph() {
  const { tree, g } = model;
  const color = (b) => laneColor(b.lane);
  const z = state.zoom;
  const svg = $('graph');
  svg.setAttribute('viewBox', `0 0 ${g.width} ${g.height}`);
  svg.setAttribute('width', g.width * z);
  svg.setAttribute('height', g.height * z);

  const markers = tree.branches.map((b) =>
    `<marker id="ah${b.id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M0,0 L10,5 L0,10 z" fill="${color(b)}"/></marker>
    <marker id="hh${b.id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
      <path d="M1,1 L9,5 L1,9" fill="none" stroke="${color(b)}" stroke-width="1.6"/></marker>`).join('');

  const hints = g.hints.map((h) =>
    `<path class="hint" data-b="${h.branch.id}" d="${h.d}" stroke="${color(h.branch)}" marker-end="url(#hh${h.branch.id})"><title>${esc(hintText(h.branch))}</title></path>`).join('');

  const edges = g.edges.map((e) =>
    `<path class="edge" data-to="${esc(e.to)}" d="${e.d}" stroke="${color(e.branch)}" marker-end="url(#ah${e.branch.id})"/>`).join('');

  const returns = g.returns.map((r) =>
    `<path class="ret" data-b="${r.branch.id}" d="${r.d}" stroke="${color(r.branch)}" marker-end="url(#ah${r.branch.id})"><title>${esc(r.branch.cadence)}</title></path>`).join('');

  const endbars = g.bars.map(({ branch: b, x, y, h }) =>
    `<g class="endbar" data-b="${b.id}" stroke="${color(b)}"><title>${esc(b.cadence)}</title>
      <line x1="${x}" y1="${y - h}" x2="${x}" y2="${y + h}"/><line class="thick" x1="${x + 6}" y1="${y - h}" x2="${x + 6}" y2="${y + h}"/></g>`).join('');

  const t = model.s.tonic;
  const badges = g.badges.map(({ branch: b, cx, cy, r, d }) =>
    `<path class="edge" data-b="${b.id}" d="${d}" stroke="${color(b)}" marker-end="url(#ah${b.id})"/>
    <g class="badge" data-b="${b.id}" data-badge="${b.id}"><title>${esc(`Resolves to the root, ${t.name} — ${b.cadence}`)}</title>
      <circle cx="${cx}" cy="${cy}" r="${r}" style="stroke:${color(b)}"/>
      <text x="${cx}" y="${cy}" dy=".35em" text-anchor="middle" style="font-size:${r + 1}px">R</text></g>`).join('');

  const { w: W, h: H } = g.size;
  const nodes = g.nodes.map((n) => {
    const c = n.chord ?? t, cx = n.x + W / 2;
    const stroke = n.parent ? ` style="stroke:${color(n.owner)}55"` : '';
    const body = g.compact
      ? `<text class="nm${c.name.length + c.roman.length > 10 ? ' long' : ''}" x="${cx}" y="${n.y + H / 2}" dy=".35em" text-anchor="middle">${esc(c.name)}<tspan class="rn" dx="5">${esc(c.roman)}</tspan></text>`
      : `<text class="rn" x="${cx}" y="${n.y + 18}" text-anchor="middle">${esc(n.parent ? c.roman + (lent(c) ? ` · ${MODE_ABBR[c.source.id]}` : '') : `${c.roman} · root`)}</text>
         <text class="nm" x="${cx}" y="${n.y + 45}" text-anchor="middle">${esc(c.name)}</text>
         <text class="nt" x="${cx}" y="${n.y + 65}" text-anchor="middle">${esc(c.notes.join(' '))}</text>`;
    return `<g class="node${n.parent ? '' : ' root'}${g.compact ? ' compact' : ''}${lent(c) ? ' borrowed' : ''}" data-id="${esc(n.id)}">
      <title>${esc(chordTitle(c))}</title>
      <rect x="${n.x}" y="${n.y}" width="${W}" height="${H}" rx="${g.compact ? 7 : 9}"${stroke}/>${body}</g>`;
  }).join('');

  const labels = g.labels.map((l) => {
    const b = l.branch;
    return `<g class="label" data-b="${b.id}"><text x="${l.x + 2}" y="${l.y}">
      ${b.special ? `<tspan class="star" fill="${color(b)}">★ </tspan>` : ''}${b.borrowed ? `<tspan class="star" fill="${color(b)}">⇄ </tspan>` : ''}<tspan class="mood" fill="${color(b)}">${esc(b.mood)}</tspan><tspan class="nm"> — ${esc(b.name)}${b.lane === 0 ? ' (main)' : ''}</tspan>
      </text><title>${esc(b.cadence)}</title></g>`;
  }).join('');

  svg.innerHTML = `<defs>${markers}</defs>${returns}${edges}${hints}${endbars}${badges}${nodes}${labels}`;
  rootDy = -1;
  stickRoot();
  focus(null);
}

/** Keeps the root chord in view while the graph scrolls down; its edges and
 *  return arrows are redrawn so they stay connected. */
let rootDy = 0;
function stickRoot() {
  const { g } = model, svg = $('graph');
  const dy = rootOffset(g, $('canvas').scrollTop / state.zoom);
  if (dy === rootDy) return;
  rootDy = dy;
  svg.querySelector('.node.root')?.setAttribute('transform', `translate(0,${dy})`);
  const p = rootPaths(g, dy);
  for (const e of p.edges) svg.querySelector(`.edge[data-to="${CSS.escape(e.to)}"]`)?.setAttribute('d', e.d);
  for (const r of p.returns) svg.querySelector(`.ret[data-b="${r.branch.id}"]`)?.setAttribute('d', r.d);
}

function hintText(b) {
  const n = b.next;
  if (!n) return '';
  return n.home
    ? `Could continue: ${b.last.chord.roman} still wants to resolve home to ${model.s.tonic.roman}`
    : `Could continue: ${b.last.chord.roman} → ${n.node.chord.roman}, carrying on as “${n.via.mood}” (${n.via.name})`;
}

/** True for chords borrowed from a parallel mode (not secondary dominants). */
const lent = (c) => c.source && c.source !== 'secondary';

function chordTitle(c) {
  const from = lent(c) ? ` · borrowed from ${c.source.name}` : c.source === 'secondary' ? ' · secondary dominant' : '';
  return `${c.name} (${c.roman})${from} — ${c.notes.join(' ')}`;
}

/** Highlights one branch's full path from the root (null = selected only). */
function focus(branch) {
  const svg = $('graph');
  const b = branch ?? model.tree.branches.find((x) => x.id === state.selected);
  svg.querySelectorAll('.on').forEach((el) => el.classList.remove('on'));
  svg.classList.toggle('focus', !!branch);
  if (!b) return;
  const ids = new Set(['root', ...b.path.map((n) => n.id)]);
  svg.querySelectorAll('.node').forEach((el) => el.classList.toggle('on', ids.has(el.dataset.id)));
  svg.querySelectorAll('.edge').forEach((el) => el.classList.toggle('on', ids.has(el.dataset.to)));
  svg.querySelectorAll(`[data-b="${b.id}"]`).forEach((el) => el.classList.add('on'));
  if (b.next) svg.querySelector(`.node[data-id="${CSS.escape(b.next.node.id)}"]`)?.classList.add('on');
}

function branchFromEvent(e) {
  const t = e.target.closest('[data-b], [data-id], [data-to]');
  if (!t) return null;
  const { branches, nodes } = model.tree;
  if (t.dataset.b) return branches.find((b) => b.id === +t.dataset.b);
  const id = t.dataset.id ?? t.dataset.to;
  return id === 'root' ? null : nodes.find((n) => n.id === id)?.owner ?? null;
}

function wireGraph() {
  const svg = $('graph');
  svg.addEventListener('mouseover', (e) => { if (!playing) focus(branchFromEvent(e)); });
  svg.addEventListener('mouseleave', () => { if (!playing) focus(null); });
  svg.addEventListener('click', (e) => {
    const node = e.target.closest('.node');
    const b = branchFromEvent(e);
    if (b) { state.selected = b.id; save(); renderDetail(); }
    if (e.target.closest('.badge')) {
      sound(model.s.tonic);
    } else if (node) {
      const n = model.tree.nodes.find((x) => x.id === node.dataset.id);
      sound(n.chord ?? model.s.tonic);
    } else if (b) {
      playBranch(b);
    }
  });
  // Each chord node drags out as a one-bar MIDI clip (the root as the tonic).
  wireMidiDrag($('canvas'), (el) => chordMidi(model.tree.nodes.find((x) => x.id === el.dataset.id)?.chord ?? model.s.tonic),
    { click: false, pick: (t) => t.closest?.('#graph .node') ?? null });
  $('canvas').addEventListener('wheel', (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    state.zoom = Math.min(1.8, Math.max(0.45, state.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1)));
    save();
    const svg2 = $('graph');
    svg2.setAttribute('width', model.g.width * state.zoom);
    svg2.setAttribute('height', model.g.height * state.zoom);
    stickRoot();
  }, { passive: false });
  $('canvas').addEventListener('scroll', stickRoot, { passive: true });
}

// ------------------------------------------------------------ detail footer

function selectedBranch() {
  return model.tree.branches.find((b) => b.id === state.selected) ?? model.tree.branches[0];
}

let playheadFor = null; // the branch the playhead belongs to
function renderDetail() {
  const b = selectedBranch();
  if (playheadFor !== b.id) { playhead = 0; playheadFor = b.id; }
  const color = laneColor(b.lane);
  const t = model.s.tonic;
  const seq = [t, ...b.chords];
  const chip = (c, i, root) => {
    const v = state.panel === 'guitar' && voicing(c);
    const pv = state.panel === 'piano' ? pianoVoiced[i] : null;
    const tip = chordTitle(c) + (v ? ` · guitar ${shapeText(v)}` : '') + (pv ? ` · piano ${pv.cc.name}: ${pv.v.notes.map((n) => n.label).join(' ')}` : '');
    return `<button class="chord${root ? ' root' : ''}${lent(c) ? ' borrowed' : ''}${v ? ' gtr' : ''}${pv ? ' pno' : ''}" data-i="${i}" title="${esc(tip)} · drag out as MIDI${v && panelStrum() ? ' (strummed)' : ''}"><b>${esc(pv ? pv.cc.name : c.name)}</b>${v ? chordBox(v) : ''}${pv ? miniKeys(pv.v) : ''}<small>${esc(c.roman)}</small></button>`;
  };
  // Piano: the sequence voice-led together (the closing root chord too).
  let pianoVoiced = [];
  if (state.panel === 'piano') {
    const all = [...seq, ...(b.end === 'resolve' ? [t] : [])];
    const pv = panelVoicings(all);
    pianoVoiced = all.map((_, i) => ({ cc: pv.ccs[i], v: pv.voicings[i] }));
  }
  const chips = seq.map((c, i) => chip(c, i, i === 0)).join('<span class="arrow">→</span>');
  cinst = { chords: [...seq, ...(b.end === 'resolve' ? [t] : [])], piano: pianoVoiced };
  const shifts = parallelShifts();
  const ending = b.end === 'resolve'
    ? `<span class="arrow">→</span>${chip(t, seq.length, true)}<span class="arrow" title="Resolves to the root">↺</span>`
      + (shifts.modes.length ? `<span class="shift" id="shift"><span class="lbl">⇄ ${shifts.label}:</span>${shifts.modes.map((m) =>
        `<button class="mode${m.id === shiftOpen ? ' open' : ''}" data-shift="${m.id}" title="${esc(m.tip)}" aria-expanded="${m.id === shiftOpen}">${esc(m.name)} ▾</button>`).join('')}${shiftMenu(shifts)}</span>` : '')
    :'<span class="end" title="Ends here">‖</span>' + (b.next
      ? `<button class="cont" id="cont" title="${esc(hintText(b))}">⇢ could continue: ${b.next.home
        ? `resolve to ${esc(t.name)}`
        : `${esc(b.next.node.chord.name)} — ${esc(b.next.via.mood)}`}</button>`
      : '');
  $('detail').innerHTML = `
    <div class="head">
      <span class="dot" style="background:${color}"></span>
      <span class="mood" style="color:${color}">${b.special ? '★ ' : ''}${b.borrowed ? '⇄ ' : ''}${esc(b.mood)}</span>
      <span class="name" title="${esc(b.name)}">${esc(b.name)}</span>
      <span class="now" id="now" aria-live="polite"></span>
      <span class="cad" title="${esc(b.cadence)}">${esc(b.cadence)}</span>
      ${seg('panel', [['names', 'Names'], ['guitar', 'Guitar', 'Show a guitar chord diagram under each chord · MIDI drags are strummed'], ['piano', 'Piano', 'Piano voicings (the piano view’s style and colour) · Play and MIDI are comped']])}
      ${state.panel === 'guitar' ? strumPopover() : ''}
      ${state.panel === 'piano' ? `<select id="pcompsel" class="select pcompsel" aria-label="Comping pattern" title="Comping for Play and MIDI (shared with the piano view)">
        <option value="auto"${state.comp === 'auto' ? ' selected' : ''}>Comp: auto (${esc(styleComp(state.styleId).name)})</option>
        ${COMPS.map((x) => `<option value="${x.id}"${state.comp === x.id ? ' selected' : ''}>Comp: ${esc(x.name)}</option>`).join('')}</select>` : ''}
    </div>
    <div class="row">
      <button class="play" id="play">${playing ? '■ Stop' : '▶ Play'}</button>
      ${chips}${ending}
      <label class="tempo">Tempo <input id="bpm" type="range" min="50" max="180" value="${state.bpm}"> <span id="bpmv">${state.bpm}</span></label>
      <button class="midi" id="midi" title="${panelStrum() ? `Drag into your DAW: this progression strummed on guitar (${esc(currentStrum().name)})` : state.panel === 'piano' ? `Drag into your DAW: this progression with piano voicings, comped (${esc(pianoComp().name)})` : 'Drag into your DAW to drop this progression in as MIDI'}">
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><g fill="currentColor"><circle cx="4" cy="3" r="1.3"/><circle cx="10" cy="3" r="1.3"/><circle cx="4" cy="7" r="1.3"/><circle cx="10" cy="7" r="1.3"/><circle cx="4" cy="11" r="1.3"/><circle cx="10" cy="11" r="1.3"/></g></svg>
        MIDI</button>
    </div>
    <div class="cinst${cinstFolded() ? ' folded' : ''}" id="cinst">
      <button class="pfold" id="cinstfold" title="${cinstFolded() ? 'Show' : 'Hide'} the ${state.panel === 'guitar' ? 'neck' : 'keyboard'}"><span class="caret">${cinstFolded() ? '▸' : '▾'}</span>${state.panel === 'guitar' ? 'Neck' : 'Keyboard'}</button>
      <div class="cinstbody" id="cinstbody"></div>
    </div>`;
  showNow(nowChord);
  renderCinst(playhead);
  if ($('cinstbody')) $('cinstbody').onclick = (e) => { const k = e.target.closest('[data-m]'); if (k) playNote(+k.dataset.m); };
  if ($('cinstfold')) $('cinstfold').onclick = () => { state.folded = { ...state.folded, [`cinst:${state.panel}`]: !cinstFolded() }; save(); renderDetail(); };
  $('play').onclick = () => (playing ? halt() : playBranch(b, playhead));
  $('detail').querySelector(`.row .chord[data-i="${playhead}"]`)?.classList.add('head');
  wireMidiDrag($('midi'), () => midiFor(b));
  // Each chord chip drags out as a one-bar MIDI clip; a click still plays it.
  $('detail').querySelectorAll('.row .chord').forEach((el) =>
    wireMidiDrag(el, () => chordMidi(+el.dataset.i >= seq.length ? t : seq[+el.dataset.i]), { click: false }));
  const cont = $('cont');
  if (cont) cont.onclick = () => {
    if (b.next.home) return sound(t);
    state.selected = b.next.via.id;
    save();
    renderDetail();
    focus(null);
  };
  wireShift(shifts);
  const head = $('detail').querySelector('.head');
  head.onclick = (e) => {
    if (e.target.closest('#pstrumbtn')) { strumOpen = !strumOpen; renderDetail(); return; }
    if (customStrumClick(e)) return;
    segClick(e);
  };
  head.oncontextmenu = (e) => { if (e.target.closest('#pstrum') && customStrumClick(e, true)) e.preventDefault(); };
  wireStrumInputs('pstrumsel', 'psteps');
  if ($('pcompsel')) $('pcompsel').onchange = (e) => update({ comp: e.target.value });
  $('bpm').oninput = (e) => { state.bpm = +e.target.value; $('bpmv').textContent = state.bpm; save(); };
  $('detail').querySelector('.row').onclick = (e) => {
    const c = e.target.closest('.chord');
    if (!c) return;
    // The clicked chord is the playhead: Play starts there; while playing, jump to it.
    playhead = +c.dataset.i;
    if (playing) return playBranch(b, playhead, false);
    $('detail').querySelectorAll('.row .chord.head').forEach((x) => x.classList.remove('head'));
    c.classList.add('head');
    renderCinst(playhead);
    sound(+c.dataset.i >= seq.length ? t : seq[+c.dataset.i]);
  };
}

// The Chords page's neck / keyboard under the play panel: the chords it can
// show (the closing root too) and, with Piano on, their voicings.
let cinst = { chords: [], piano: [] };
// Folded per panel mode; with Piano on the chips already show the keys, so it starts folded.
const cinstFolded = () => state.folded[`cinst:${state.panel}`] ?? state.panel === 'piano';

/** Shows chord `i` of the play panel on the neck (Guitar) or keyboard (Piano). */
function renderCinst(i) {
  const el = $('cinstbody');
  if (!el || cinstFolded()) return;
  const c = cinst.chords[Math.min(i, cinst.chords.length - 1)];
  if (!c) return;
  if (state.panel === 'piano') {
    const pv = cinst.piano[Math.min(i, cinst.piano.length - 1)];
    el.innerHTML = pv ? chordKeys(pv.v) : '';
  } else if (state.panel === 'names') {
    // The notes Play sounds (voice-led like playSequence), named from the chord.
    const ms = voiceSequence(cinst.chords)[Math.min(i, cinst.chords.length - 1)];
    const name = new Map(c.semis.map((x, j) => [mod(c.pc + x, 12), c.notes[j]]));
    el.innerHTML = chordKeys({ notes: ms.map((m, j) => ({ midi: m, hand: j ? 'R' : 'L', bass: !j, name: name.get(mod(m, 12)) ?? '' })) });
  } else {
    const v = fretboardView({ instrumentId: 'guitar', rootPc: state.rootPc, modeId: state.modeId, scaleId: state.hornScale, chord: c });
    el.innerHTML = neckSvg(v, voicing(c)).replace('id="neck"', 'id="cneck"');
  }
}

// Whether the play panel's Strum ▾ popover is open (kept across re-renders).
let strumOpen = false;

/** Strum ▾ in the play panel header (Guitar on): the guitar view's pattern
 *  picker, arrow strip and custom editor, opening upwards. Same setting. */
function strumPopover() {
  const pat = currentStrum(), custom = state.strum === 'custom', on = state.pStrum;
  return `<div class="hoptwrap pstrum" id="pstrum">
    <button class="hoptbtn${strumOpen ? ' open' : ''}" id="pstrumbtn" aria-expanded="${strumOpen}" title="Strumming for Play and MIDI (pattern shared with the guitar view)">Strum: ${esc(!on ? 'Off' : custom ? 'Custom' : pat.name)} ▾</button>
    <div class="hopts"${strumOpen ? '' : ' hidden'}>
      <div class="hfield"><span>Pattern</span><select id="pstrumsel" class="select" aria-label="Strumming pattern"><option value="off"${on ? '' : ' selected'}>Off: piano chords</option>${strumOptions(on)}</select></div>
      ${on ? `${strumStrip(pat, custom)}
      ${custom ? customStrumControls('psteps') : `<span class="gpattip">${esc(pat.tip)}</span>`}
      <span class="gpattip">Play, chord clicks and MIDI drags use this pattern.</span>` : '<span class="gpattip">Play and MIDI use piano chords; the diagrams stay.</span>'}
    </div>
  </div>`;
}

document.addEventListener('mousedown', (e) => {
  if (!strumOpen || e.target.closest('#pstrum')) return;
  // Hide without re-rendering, so the click under the pointer still lands.
  strumOpen = false;
  $('pstrum')?.querySelector('.hopts')?.setAttribute('hidden', '');
  $('pstrumbtn')?.classList.remove('open');
});

/** Small chord diagram: strings low E (left) to high E (ukulele: G C E A),
 *  four frets, nut or a start-fret number, x / o above muted and open strings. */
function chordBox(v, k = 1) {
  const n = v.frets.length, last = n - 1;
  // 7 strings sit a little closer so the box keeps its width.
  const base = baseFret(v), dx = n > 6 ? 6 : 7, dy = 9, x0 = 10 + (42 - n * dx) / 2, y0 = 9;
  const sx = (s) => x0 + s * dx, fy = (f) => y0 + (f - base + 0.5) * dy;
  const strings = v.frets.map((_, s) => `<line x1="${sx(s)}" y1="${y0}" x2="${sx(s)}" y2="${y0 + 4 * dy}"/>`).join('');
  const frets = [0, 1, 2, 3, 4].map((i) => `<line x1="${sx(0)}" y1="${y0 + i * dy}" x2="${sx(last)}" y2="${y0 + i * dy}"/>`).join('');
  const marks = v.frets.map((f, s) => f < 0
    ? `<text class="mx" x="${sx(s)}" y="${y0 - 2.5}">×</text>`
    : f === 0 ? `<circle class="mo" cx="${sx(s)}" cy="${y0 - 4.5}" r="2"/>` : '').join('');
  const b = v.barre;
  const barre = b ? `<rect class="fd" x="${sx(b.from) - 2.8}" y="${fy(b.fret) - 2.8}" width="${sx(b.to) - sx(b.from) + 5.6}" height="5.6" rx="2.8"/>` : '';
  const dots = v.frets.map((f, s) => (f > 0 && !(b && f === b.fret && s >= b.from && s <= b.to)
    ? `<circle class="fd" cx="${sx(s)}" cy="${fy(f)}" r="2.8"/>` : '')).join('');
  const nut = base === 1 ? `<line class="nut" x1="${sx(0) - 0.5}" y1="${y0}" x2="${sx(last) + 0.5}" y2="${y0}"/>`
    : `<text class="fr" x="${x0 - 4}" y="${fy(base) + 2.5}">${base}</text>`;
  const h = y0 + 4 * dy + 2;
  return `<svg class="gbox" viewBox="0 0 50 ${h}" width="${50 * k}" height="${h * k}" aria-hidden="true">${frets}${strings}${nut}${barre}${dots}${marks}</svg>`;
}

// Parallel modes to shift into after a resolved branch, most common first.
const SHIFT_ORDER = {
  major: ['aeolian', 'dorian', 'phrygian', 'harmonic', 'melodic', 'locrian'],
  minor: ['ionian', 'mixolydian', 'lydian', 'phrygdom'],
};
const isMinorMode = (m) => m.tonic !== 'I';

/** Modes on the same root with the opposite tonic quality (major ↔ minor)
 *  that the current style has progressions for: up to three, each with its
 *  own progression tree so the menu can list and preview its branches. */
function parallelShifts() {
  const { mode, style, key } = model.s;
  const minor = isMinorMode(mode);
  const usable = styleModes(style);
  const modes = SHIFT_ORDER[minor ? 'minor' : 'major'].filter((id) => usable.includes(id)).slice(0, 3)
    .map((id) => {
      const m = MODES.find((x) => x.id === id);
      const s = suggest({ ...state, modeId: id });
      return { id, name: m.name, tonic: s.tonic, tree: buildTree(s.templates), tip: `Same root: ${key.name} ${m.name}` };
    });
  return { label: minor ? 'parallel major' : 'parallel minor', modes };
}

// The mode whose progression list is open above its shift button, if any.
let shiftOpen = null;

/** The open mode's progressions, one row each: colour dot, mood, preview
 *  button and the chords in play-panel style. */
function shiftMenu(shifts) {
  const m = shifts.modes.find((x) => x.id === shiftOpen);
  if (!m) return '';
  const rows = m.tree.branches.map((b) => {
    const seq = [m.tonic, ...b.chords].map((c, i) =>
      `<span class="c${lent(c) ? ' borrowed' : ''}" data-i="${i}" title="${esc(chordTitle(c))}">${esc(c.name)}</span>`).join('<span class="arrow">→</span>');
    const end = b.end === 'resolve' ? '<span class="arrow" title="Resolves to the root">↺</span>' : '<span class="end" title="Ends here">‖</span>';
    return `<div class="srow" role="option" tabindex="-1" data-b="${b.id}" title="${esc(b.name)}">
      <span class="dot" style="background:${laneColor(b.lane)}"></span>
      <span class="smood">${esc(b.mood)}</span>
      <button class="sprev" title="Preview · right-click: play the selected progression first, then this one">▶</button>
      <span class="sseq">${seq}${end}</span></div>`;
  }).join('');
  return `<div class="shiftmenu" role="listbox" aria-label="${esc(m.name)} progressions">${rows}</div>`;
}

function closeShift() {
  if (shiftOpen === null) return;
  shiftOpen = null;
  stop();
  renderDetail();
}

function wireShift(shifts) {
  const el = $('shift');
  if (!el) return;
  const m = shifts.modes.find((x) => x.id === shiftOpen);
  const rows = [...el.querySelectorAll('.srow')];
  // Keep the menu inside the window: slide it left if it would overflow.
  const menu = el.querySelector('.shiftmenu');
  if (menu) {
    const over = menu.getBoundingClientRect().right - (innerWidth - 12);
    if (over > 0) menu.style.left = `${-over}px`;
  }
  el.onclick = (e) => {
    const btn = e.target.closest('[data-shift]');
    if (btn) {
      shiftOpen = shiftOpen === btn.dataset.shift ? null : btn.dataset.shift;
      stop();
      renderDetail();
      $('shift')?.querySelector('.srow')?.focus();
      return;
    }
    const row = e.target.closest('.srow');
    if (!row) return;
    const b = m.tree.branches.find((x) => x.id === +row.dataset.b);
    if (e.target.closest('.sprev')) previewShift(m, b, row);
    else pickShift(m.id, b.id);
  };
  // Right-click ▶ plays the selected progression first, then this one.
  el.oncontextmenu = (e) => {
    const row = e.target.closest('.srow');
    if (!row || !e.target.closest('.sprev')) return;
    e.preventDefault();
    e.stopPropagation();
    previewShift(m, m.tree.branches.find((x) => x.id === +row.dataset.b), row, true);
  };
  el.onkeydown = (e) => {
    const i = rows.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); closeShift(); el.querySelector('.mode.open')?.focus(); }
    else if (!rows.length) return;
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const n = e.key === 'ArrowDown' ? i + 1 : i - 1;
      rows[(n + rows.length) % rows.length].focus();
    } else if (e.key === 'Enter' && i >= 0) {
      e.preventDefault();
      pickShift(m.id, +rows[i].dataset.b);
    } else if (e.key === ' ' && i >= 0) {
      e.preventDefault();
      e.stopPropagation();
      previewShift(m, m.tree.branches.find((x) => x.id === +rows[i].dataset.b), rows[i]);
    }
  };
}

/** Plays a branch of the other mode without switching to it. With chain,
 *  the selected progression plays first, so you hear the shift itself. */
function previewShift(m, b, row, chain = false) {
  if (playing) halt();
  const first = chain ? sequenceFor(selectedBranch()) : { chords: [], beats: [] };
  const second = sequenceFor(b, m.tonic);
  const chords = [...first.chords, ...second.chords], beats = [...first.beats, ...second.beats];
  const n = first.chords.length;
  const clear = () => document.querySelectorAll('#detail .playing').forEach((x) => x.classList.remove('playing'));
  playSequence(chords, state.bpm, beats, (i) => {
    clear();
    if (i < n) $('detail').querySelector(`.row .chord[data-i="${i}"]`)?.classList.add('playing');
    // The closing root chord (phrase length) lights up the first chip again.
    else row.querySelector(`.c[data-i="${i - n > b.chords.length ? 0 : i - n}"]`)?.classList.add('playing');
    showNow(chords[i]);
  }, () => { clear(); showNow(null); }, panelRhythm(chords, beats));
}

/** Switches to the parallel mode with the chosen branch selected. */
function pickShift(modeId, branchId) {
  shiftOpen = null;
  update({ modeId });
  if (model.tree.branches.some((b) => b.id === branchId)) {
    state.selected = branchId;
    save();
    renderDetail();
    focus(null);
  }
}

document.addEventListener('mousedown', (e) => {
  if (shiftOpen !== null && !e.target.closest('#shift')) closeShift();
});

// ------------------------------------------------------------ MIDI drag-out

/** The selected progression as MIDI: what Play plays, at the current tempo. */
function midiFor(b) {
  const { chords, beats } = sequenceFor(b);
  const { style, mode, key } = model.s;
  const modeName = style.id === 'theory' ? mode.name : `${mode.name} ${style.name}`;
  const strum = panelStrum();
  const piano = state.panel === 'piano' ? ` (${pianoComp().name} piano)` : '';
  const name = midiFileName(key.name, modeName, b.name + (strum ? ` (${strum.name} guitar)` : piano));
  return { name, bytes: chordsMidi(chords, beats, name) };
}

/** One chord as a one-bar MIDI clip, e.g. "F (IV) - C Ionian.mid". */
function chordMidi(c) {
  const { style, mode, key } = model.s;
  const modeName = style.id === 'theory' ? mode.name : `${mode.name} ${style.name}`;
  const strum = panelStrum();
  const name = midiFileName(c.name, `(${c.roman})`, `${key.name} ${modeName}${strum ? ` - ${strum.name} guitar` : ''}`);
  return { name, bytes: chordsMidi([c], [4], name) };
}

/** The play panel's strumming pattern: with Guitar on and Strum not Off,
 *  the guitar view's pattern (shared setting), else null. */
const panelStrum = () => (state.panel === 'guitar' && state.pStrum ? currentStrum() : null);

/** Strum events for chords in the play panel, or null (piano) when
 *  strumming is off or a chord has no guitar shape. */
function panelRhythm(chords, beats) {
  if (state.panel === 'piano') return panelComp(chords, beats);
  const pat = panelStrum();
  const shapes = pat ? chords.map((c) => voicing(c)) : [];
  if (!pat || shapes.some((v) => !v)) return null;
  return strumProgression(pat, shapes.map(voicingMidi), beats);
}

/** Play-panel MIDI: piano chords, or the guitar shapes strummed with the
 *  panel's pattern (GM steel guitar), the same as Play. */
function chordsMidi(chords, beats, fileName) {
  const name = fileName.replace(/\.mid$/, '');
  const events = panelRhythm(chords, beats);
  if (!events) return progressionToMidi(chords, { bpm: state.bpm, beats, name });
  const starts = beats.map((_, i) => beats.slice(0, i).reduce((a, x) => a + x, 0));
  const piano = state.panel === 'piano';
  return notesToMidi(piano ? compMidiNotes(events) : strumNotes(events), {
    bpm: state.bpm, program: piano ? GM_PIANO : GM_GUITAR, name,
    markers: chords.map((c, i) => ({ at: starts[i], text: c.name })),
  });
}

function flashMidi(btn, text, cls) {
  btn.dataset.msg = text;
  btn.classList.add(cls);
  setTimeout(() => { btn.classList.remove(cls); delete btn.dataset.msg; }, 2200);
}

/** Makes `btn` drag out the MIDI file that build() returns ({ name, bytes }).
 *  With click: false its own click is left alone (no "drag me" hint).
 *  With pick, `btn` is a container: pick(target) finds the item under the
 *  pointer (or null: no drag) and build(item) makes its file. */
function wireMidiDrag(btn, build, { click = true, pick = null } = {}) {
  const tauri = window.__TAURI__?.core;
  if (!tauri) {
    // Plain browser: let Chromium drag the file out itself (drops onto the desktop).
    let item = btn;
    btn.draggable = !pick;
    if (pick) btn.onmousedown = (e) => { item = pick(e.target); btn.draggable = !!item; };
    btn.ondragstart = (e) => {
      if (!item) return;
      const { name, bytes } = build(item);
      const url = URL.createObjectURL(new Blob([bytes], { type: 'audio/midi' }));
      e.dataTransfer.setData('DownloadURL', `audio/midi:${name}:${url}`);
      e.dataTransfer.effectAllowed = 'copy';
    };
    if (click) btn.onclick = () => flashMidi(btn, 'Drag me out', 'hint');
    return;
  }
  // Desktop app: once the pointer has moved a few pixels with the button held,
  // hand a real file to the OS drag, which DAWs accept like one from Explorer.
  btn.onmousedown = (e) => {
    if (e.button !== 0) return;
    const item = pick ? pick(e.target) : btn;
    if (!item) return;
    e.preventDefault();
    const x0 = e.clientX, y0 = e.clientY;
    const done = () => { removeEventListener('mousemove', move); removeEventListener('mouseup', done); };
    const move = (ev) => {
      if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 4) return;
      done();
      const { name, bytes } = build(item);
      item.classList.add('dragging');
      tauri.invoke('drag_midi', { name, bytes: Array.from(bytes) })
        .catch((err) => { console.error(err); if (!pick) flashMidi(btn, 'Drag failed', 'error'); })
        .finally(() => item.classList.remove('dragging'));
    };
    addEventListener('mousemove', move);
    addEventListener('mouseup', done);
  };
  if (click) btn.onclick = () => flashMidi(btn, 'Drag me into your DAW', 'hint');
}

// ------------------------------------------------------------ playback

/** What a progression sounds like, shared by Play and the MIDI export.
 *  'phrase': 2 beats per chord, then back to the root if it resolves.
 *  'loop': 1 bar per chord, no closing chord, and the last chord held so the
 *  loop fills a whole number of 4-bar phrases (4 chords -> 4 bars, 5 -> 8). */
function sequenceFor(b, tonic = model.s.tonic) {
  const chords = [tonic, ...b.chords];
  const nodeIds = ['root', ...b.path.map((n) => n.id)];
  if (state.length === 'loop') {
    const beats = chords.map(() => 4);
    beats[beats.length - 1] += (Math.ceil(chords.length / 4) * 4 - chords.length) * 4;
    return { chords, nodeIds, beats };
  }
  if (b.end === 'resolve') {
    chords.push(tonic);
    // In R-node view the resolution lights up the branch's R node, not the root.
    nodeIds.push(state.returnStyle === 'node' ? `badge:${b.id}` : 'root');
  }
  return { chords, nodeIds, beats: chords.map(() => 2) };
}

// The chord currently sounding, shown next to the title in the play panel.
let nowChord = null, nowTimer = 0;

function showNow(c) {
  nowChord = c;
  const el = $('now');
  if (!el) return;
  el.innerHTML = c ? `<span class="note">♪</span><span class="tones">${esc(c.notes.join(' '))}</span>` : '';
  el.classList.toggle('on', !!c);
}

/** Plays one chord and shows its notes until it fades. */
function sound(c) {
  const v = panelStrum() && voicing(c);
  if (state.panel === 'piano') playNotes(panelVoicings([c]).voicings[0].notes.map((n) => n.midi));
  else if (v) playStrum(voicingMidi(v)); else playChord(c);
  showNow(c);
  clearTimeout(nowTimer);
  nowTimer = setTimeout(() => { if (!playing) showNow(null); }, 1600);
}

function halt() {
  stop();
  playing = false;
  clearTimeout(nowTimer);
  nowChord = null;
  document.querySelectorAll('.playing').forEach((el) => el.classList.remove('playing'));
  focus(null);
  renderDetail();
}

function playBranch(b, startAt = 0, countIn = false) {
  if (b.id !== state.selected) playhead = 0;
  state.selected = b.id;
  save();
  playing = true;
  renderDetail();
  focus(b);
  const { chords, nodeIds, beats } = sequenceFor(b);
  playSequence(chords, state.bpm, beats, (i) => {
    document.querySelectorAll('.playing').forEach((el) => el.classList.remove('playing'));
    const id = nodeIds[i];
    const sel = id.startsWith('badge:') ? `#graph .badge[data-badge="${id.slice(6)}"]` : `#graph .node[data-id="${CSS.escape(id)}"]`;
    document.querySelector(sel)?.classList.add('playing');
    document.querySelector(`#detail .chord[data-i="${i}"]`)?.classList.add('playing');
    if ($('play')) $('play').textContent = '■ Stop';
    showNow(chords[i]);
    renderCinst(i);
  }, () => { playhead = 0; halt(); }, panelRhythm(chords, beats), {
    countIn, startAt: Math.min(startAt, chords.length - 1),
    onCount: (n) => { const p = $('play'); if (p) p.textContent = `■ ${n + 1}…`; },
  });
}

// ------------------------------------------------------------ sax view

// What the grid shows: null = the scale, else an index into the progression
// (0 = root chord). Follows the backing track while it plays.
let hornFocus = null;
let linePlaying = false, alongPlaying = false;

// The sax, ocarina and recorder views are one view (`#horn`) with a
// different instrument family: range, registers, fingering chart and
// diagram. Each keeps its own instrument (and model) in state.
const HORN_VIEWS = { sax: 'instrument', ocarina: 'ocInstrument', recorder: 'recInstrument', brass: 'brInstrument', whistle: 'whInstrument', flute: 'flInstrument', clarinet: 'clInstrument', trombone: 'tbInstrument', voice: 'vcInstrument', kalimba: 'kaInstrument', harmonica: 'hmInstrument' };
const isOcarina = () => state.view === 'ocarina';
const isHornView = () => state.view in HORN_VIEWS;
const instKey = () => HORN_VIEWS[state.view] ?? 'instrument';
const hornInstId = () => state[instKey()];
/** The model of the shown family: ocarina type or recorder fingering. */
const famModel = () => (state.view === 'recorder' ? state.recModel : state.ocModel);
/** Range, registers … of the shown instrument (the ocarina's by model). */
const fam = (inst = currentInst()) => familyOf(inst, famModel());
/** "Alto sax", "Alto C ocarina · 6-hole pendant", "Alto recorder · German". */
const instTitle = (inst) => (inst.family === 'ocarina' ? `${inst.name} · ${ocModel(state.ocModel).name}`
  : inst.family === 'recorder' && state.recModel !== 'baroque' ? `${inst.name} · ${recModel(state.recModel).name}` : inst.name);

const hornModel = (chord = null) => hornView({
  instrumentId: hornInstId(), model: famModel(), pitch: state.pitch, rootPc: state.rootPc, modeId: state.modeId,
  scaleId: state.hornScale, chord,
});

const modeLabel = (m) => m.name + (m.alias ? ` (${m.alias})` : '');
const fnName = { R: 'root', 2: '2nd', 3: '3rd', 4: '4th', 5: '5th', 6: '6th', 7: '7th', 9: '9th' };

/** Segmented control bound to a state key; values are compared as strings. */
const seg = (key, opts) => `<div class="seg" data-set="${key}">${opts.map(([v, label, tip]) =>
  `<button data-v="${v}" class="${String(state[key]) === String(v) ? 'on' : ''}"${tip ? ` title="${esc(tip)}"` : ''}>${esc(label)}</button>`).join('')}</div>`;

/** The selected progression in the sax view: concert chords (root chord
 *  first), each re-spelled in the shown pitch, and its guide-tone line. */
function hornProgression() {
  const b = selectedBranch();
  const chords = [model.s.tonic, ...b.chords];
  const h = hornModel();
  const layers = chords.map((c) => chordLayer(c, model.s.key, h.key));
  return { b, chords, layers, line: guideLine(layers, h.inst, state.pitch, famModel()) };
}

/** Bars per chord for the play-along, the last chord held so the loop fills
 *  whole 4-chord phrases. */
function alongBeats(n) {
  const beats = Array.from({ length: n }, () => 4 * state.bars);
  beats[n - 1] += (Math.ceil(n / 4) * 4 - n) * 4 * state.bars;
  return beats;
}

function renderHorn() {
  const h = hornModel(), inst = h.inst, written = state.pitch === 'written';
  const nm = (n) => formatNote(n.letter, n.acc, state.names);
  const p = hornProgression();
  if (hornFocus !== null && hornFocus >= p.chords.length) hornFocus = null;

  // Title: the key in the pitch shown, the other pitch underneath.
  // The title names the scale chosen with the scale chips; with a soloing
  // scale (pentatonic, blues) the key it belongs to goes underneath.
  const solo = h.scale.id !== 'mode';
  // An instrument that sounds as written (Alto C ocarina) needs no pitch tag.
  const pitchTag = inst.shift ? ` (${written ? 'written' : 'concert'})` : '';
  $('keyTitle').textContent = solo
    ? `${instTitle(inst)} — ${nm(h.tonic)} ${h.scale.name.toLowerCase()}${pitchTag}`
    : `${instTitle(inst)} — ${nm(h.key)} ${modeLabel(h.mode)}${pitchTag}`;
  const keyLine = solo ? `Key: ${nm(h.key)} ${h.mode.name}. ` : '';
  const isIn = inst.family === 'voice' || inst.family === 'harmonica' ? '' : ` is in ${inst.key}:`; // 'Harmonica in G' says it already
  $('keyFeel').textContent = keyLine + (inst.family === 'voice' && !inst.shift ? `${inst.name} range, ${inst.bassClef ? 'bass' : 'treble'} clef.` : written
    ? `Concert ${nm(h.otherKey)} ${h.mode.name}. The ${lowName(inst)}${isIn ? `${isIn} it` : ''} ${soundsLine(inst)}.`
    : `Written ${nm(h.otherKey)} ${h.mode.name} for ${lowName(inst)} (${isIn ? `in ${inst.key}: ` : ''}${soundsLine(inst)}).`);
  // Harmonica: the key on a C harp's tab is a position (2nd = cross harp).
  if (inst.family === 'harmonica') $('keyFeel').textContent += ` ${harpPosition((written ? h.key : h.otherKey).pc).label}.`;
  $('keyFeel').title = $('keyFeel').textContent; // the line is cut off when space is short

  const branches = model.tree.branches.map((b) =>
    `<option value="${b.id}"${b.id === p.b.id ? ' selected' : ''}>${esc(b.mood)} — ${esc(b.name)}</option>`).join('');
  const chips = p.layers.map((l, i) =>
    `<button class="hchord${i === 0 ? ' root' : ''}${lent(p.chords[i]) ? ' borrowed' : ''}" data-ci="${i}" title="${esc(chordTitle(p.chords[i]))}">
      <b>${esc(chordSymbol(l, state.names))}</b><small>${esc(p.chords[i].roman)}</small></button>`).join('<span class="arrow">→</span>');
  const ending = p.b.end === 'resolve' ? '<span class="arrow" title="Resolves to the root">↺</span>' : '<span class="end" title="Ends here">‖</span>';
  const triadHint = state.guideLine && state.color === 'triad'
    ? `<span class="hhint">Triads have no 7th, so the line uses 3rds and roots. <button class="link" id="use7">Use 7th chords</button></span>` : '';

  // Header: instrument, pitch and the display options (a dropdown panel).
  $('saxbar').innerHTML = `
    ${inst.family === 'ocarina' ? `<select id="ocmodel" class="select" aria-label="Ocarina type" title="${esc(ocModel(state.ocModel).tip)}">${OC_MODELS.map((m) =>
      `<option value="${m.id}"${m.id === state.ocModel ? ' selected' : ''} title="${esc(m.tip)}">${esc(m.name)}</option>`).join('')}</select>` : ''}
    <select id="inst" class="select" aria-label="Instrument">${instrumentsOf(inst.family).map((i) =>
      `<option value="${i.id}"${i.id === inst.id ? ' selected' : ''}>${esc(i.name)}${!['ocarina', 'voice', 'harmonica'].includes(i.family) ? ` (${i.key})` : ''}</option>`).join('')}</select>
    ${inst.shift ? seg('pitch', [['written', 'Written', 'What the player reads (the fingered note)'], ['concert', 'Concert', 'What sounds: piano pitch']]) : ''}
    <div class="hoptwrap">
      <button class="hoptbtn${optsOpen ? ' open' : ''}" id="hoptbtn" aria-expanded="${optsOpen}">Options ▾</button>
      <div class="hopts" id="hopts"${optsOpen ? '' : ' hidden'}>
        <div class="hfield"><span>Note names</span>${seg('names', [['letters', 'C D E'], ['dutch', 'Cis Bes', 'Dutch: Cis, Bes, Es, As'], ['fixed', 'Do Re Mi', 'Fixed do: Do is always C']])}</div>
        <div class="hfield"><span>Movable do</span>${seg('solfa', [[false, 'Off'], [true, 'On', 'Syllables by scale degree: Do is the key’s tonic']])}</div>
        ${state.solfa ? `<div class="hfield"><span>Minor keys</span>${seg('minorDo', [['do', 'Do-based', 'Minor tonic is Do (♭3 = Me)'], ['la', 'La-based', 'Minor tonic is La']])}</div>` : ''}
        <div class="hfield"><span>Show</span>${seg('show', [['both', 'Staff + grid'], ['staff', 'Staff'], ['grid', 'Grid']])}</div>
        <div class="hfield"><span>Names under notes</span>${seg('underNames', [[true, 'On'], [false, 'Off']])}</div>
        ${hasFingering() ? `<div class="hfield"><span>Fingering strip</span>${seg('strip', [[true, 'On', 'Small fingering charts under the scale staff'], [false, 'Off']])}</div>` : ''}
        ${inst.family === 'recorder' ? `<div class="hfield"><span>Fingering</span>${seg('recModel', REC_MODELS.map((m) => [m.id, m.name, m.tip]))}</div>` : ''}
        ${inst.family === 'sax' ? `<div class="hfield"><span>Fingering chart</span>${seg('fingerLayout', LAYOUTS.map((l) => [l.id, l.name, l.tip]))}</div>` : ''}
      </div>
    </div>`;
  $('inst').onchange = (e) => update({ [instKey()]: e.target.value });
  if ($('ocmodel')) $('ocmodel').onchange = (e) => update({ ocModel: e.target.value });

  $('horn').innerHTML = `
    <div class="hprog">
      <select id="hbranch" class="select" aria-label="Progression" title="Progression">${branches}</select>
      <div class="hchords" id="hchords">
        <span class="chiplabel" title="The notes to improvise with: the key's full scale, or a smaller pentatonic or blues set">Solo with</span>
        <span class="scalechips">${SCALES.map((s) => `<button class="hchord scalechip" data-ci="-1" data-scale="${s.id}"
          title="Show the ${esc(s.id === 'mode' ? `${h.mode.name} scale` : s.name.toLowerCase())}">${esc(s.id === 'mode' ? h.mode.name : s.short ?? s.name)}</button>`).join('')}</span>
        <span class="sep"></span>${chips}${ending}
      </div>
    </div>
    <div class="hplay">
      ${metroButton()}<button class="play" id="halong" title="The progression on a loop, from the chord shown · Space">${alongPlaying ? '■ Stop' : '▶ Play'}</button>
      <button class="mic${micOn() ? ' on' : ''}" id="hmic" title="Tuner: listens to your ${esc(instWord())}. Nothing is recorded or saved.">${micOn() ? '● Listening' : '🎤 Listen'}</button>
      <div class="hfield inline"><span>Guide-tone line</span>${seg('guideLine', [[false, 'Off'], [true, 'On', 'Play and show a smooth line through each chord’s 3rd and 7th']])}</div>
      <div class="hfield inline"><span>Bars per chord</span>${seg('bars', [[1, '1'], [2, '2']])}</div>
      <label class="tempo">Tempo <input id="hbpm" type="range" min="50" max="180" value="${state.bpm}"> <span id="hbpmv">${state.bpm}</span></label>
      <button class="mic" id="hprint" title="One page: the scale with fingerings, chord tones for each chord, and the lead sheet. Print it or save it as a PDF.">🖨 Practice sheet</button>
      ${triadHint}
    </div>
    <div id="hline"></div>
    <div id="hfocus"></div>
    <div class="hmid">
      <div class="staffbox tunerbox" id="htuner"${micOn() || micError ? '' : ' hidden'}></div>
      <div class="hstaves" id="hstaves"${state.show === 'grid' ? ' hidden' : ''}></div>
      <div class="staffbox fingerbox" id="hfinger"></div>
    </div>
    <div class="hgrid" id="hgrid"${state.show === 'staff' ? ' hidden' : ''}></div>
    <div class="hlegend" id="hlegend"></div>`;
  $('hbranch').onchange = (e) => {
    stopHorn();
    state.selected = +e.target.value;
    hornFocus = null;
    save();
    renderDetail();
    renderHorn();
  };
  $('hbpm').oninput = (e) => { state.bpm = +e.target.value; $('hbpmv').textContent = state.bpm; save(); };
  const use7 = $('use7');
  if (use7) use7.onclick = () => update({ color: 'seventh' });
  renderFocus(p);
}

/** The part that follows the focused chord: guide-line chips, the scale or
 *  "over this chord" panel, the grid and its legend. */
function renderFocus(p = hornProgression()) {
  const chord = hornFocus === null ? null : p.chords[hornFocus];
  const h = hornModel(chord);
  const nm = (n) => formatNote(n.letter, n.acc, state.names);
  // Movable do: on the scale view Do is the scale's tonic; over a chord it
  // stays the key's tonic, which is what shows the chord's function.
  const syl = (n) => (chord
    ? solfa(n, h.keyTonic, { minor: h.mode.tonic !== 'I', la: state.minorDo === 'la' })
    : solfa(n, h.tonic, { minor: h.minor, la: state.minorDo === 'la' }));
  const lineNote = state.guideLine && hornFocus !== null ? p.line[hornFocus] : null;

  document.querySelectorAll('#hchords .hchord').forEach((el) => {
    if (el.dataset.scale) {
      // The chosen scale: lit while it is shown, marked while a chord is.
      const mine = el.dataset.scale === state.hornScale;
      el.classList.toggle('on', mine && hornFocus === null);
      el.classList.toggle('sel', mine && hornFocus !== null);
    } else el.classList.toggle('on', +el.dataset.ci === (hornFocus ?? -1));
  });

  $('hline').innerHTML = state.guideLine
    ? `<div class="hlinerow"><span class="lbl">Guide-tone line</span>${p.line.map((n, i) =>
      `<button class="hln${i === hornFocus ? ' on' : ''}" data-ci="${i}" title="${esc(fnName[n.fn])} of ${esc(chordSymbol(p.layers[i], state.names))}">
        <b>${esc(nm(n))}</b><small>${esc(n.fn)}</small></button>`).join('<span class="arrow">→</span>')}
        ${midiButton('hmidiLine', 'Drag out the guide-tone line, with the chords as a second track (concert pitch, play-along bar lengths)')}</div>`
    : '';
  if ($('hmidiLine')) wireMidiDrag($('hmidiLine'), () => lineMidi(p));

  if (!chord) {
    const scaleTitle = `${nm(h.tonic)} ${h.scale.id === 'mode' ? modeLabel(h.mode) : h.scale.name.toLowerCase()}`;
    $('hfocus').innerHTML = `<div class="hscale">
      <h3>${esc(scaleTitle)}</h3>
      <div class="hnotes">${h.notes.map((n, i) =>
        `<button class="hnote${i === 0 ? ' tonic' : ''}${n.blue ? ' blue' : ''}" data-pc="${n.pc}" title="${n.blue ? 'Blue note' : ''}">
          <b>${esc(nm(n))}</b>${state.solfa ? `<i>${esc(syl(n))}</i>` : ''}<small>${esc(degreeLabel(n, h.tonic))}</small></button>`).join('')}</div>
      <button class="play" id="hplay">${linePlaying ? '■ Stop' : '▶ Play scale'}</button>
      <button class="mic${exercise ? ' on' : ''}" id="hexer" title="Play this scale on your ${esc(instWord())}, up and down: the app listens and moves on when each note is right">${exercise ? '■ Stop exercise' : '🎯 Play it back'}</button>
      ${midiButton('hmidiScale', 'Drag into your DAW or MuseScore: this scale up and down, as Play scale plays it (concert pitch)')}</div>`;
  } else {
    const l = h.layer, sym = chordSymbol(l, state.names);
    const from = lent(chord) ? `borrowed from ${chord.source.name}` : chord.source === 'secondary' ? 'secondary dominant' : '';
    const scaleName = `${nm(l.root)} ${l.scaleMode ? l.scaleMode.name : 'scale'}`;
    const change = l.changes.length
      ? `changes ${l.changes.map((c) => `${nm(c.from)} → ${nm(c.to)}`).join(', ')}`
      : 'the key’s own notes, nothing changes';
    $('hfocus').innerHTML = `<div class="hscale over">
      <h3>Over ${esc(sym)} <small>${esc(chord.roman)}${from ? ` · ${esc(from)}` : ''}</small></h3>
      <div class="hnotes">${l.tones.map((t) =>
        `<button class="hnote tone${t.guide ? ' guide' : ''}${t.fn === 'R' ? ' tonic' : ''}" data-pc="${t.pc}" title="${esc(fnName[t.fn])}${t.guide ? ' · guide tone' : ''}">
          <b>${esc(nm(t))}</b>${state.solfa ? `<i>${esc(syl(t))}</i>` : ''}<small>${esc(t.fn)}</small></button>`).join('')}</div>
      <div class="hover-text">
        <div><span class="k">Guide tones</span>${[l.third, l.seventh].filter((t, i, a) => a.indexOf(t) === i).map((t) => `${esc(nm(t))} (${fnName[t.fn]})`).join(' · ')}</div>
        <div><span class="k">Scale</span>${esc(scaleName)}: ${esc(l.scale.map(nm).join(' '))} — ${esc(change)}</div>
      </div></div>`;
  }

  if ($('hmidiScale')) wireMidiDrag($('hmidiScale'), scaleMidi);
  renderStaves(h, p, chord, nm, syl);
  renderFinger();
  // Grid and staves were rebuilt: put the tuner marks back after this.
  queueMicrotask(() => { renderTuner(true); markHeard(); });

  // One row per octave (high at the top), one column per pitch class, so the
  // same note lines up vertically and the scale's repeating shape shows.
  const written = state.pitch === 'written', inst = h.inst;
  const rows = new Map();
  for (const c of h.cells) {
    const r = Math.floor(c.midi / 12) - 1;
    if (!rows.has(r)) rows.set(r, Array(12).fill(null));
    rows.get(r)[c.pc] = c;
  }
  const registers = fam(inst).registers;
  const regTip = Object.fromEntries(registers.map((r) => [r.id, r.tip]));
  const cell = (c) => {
    if (!c) return '<span class="hcell empty"></span>';
    const here = `${nm(c)}${c.octave}`, there = `${formatNote(c.other.letter, c.other.acc, state.names)}${c.other.octave}`;
    const tip = (written ? `Written ${here} · sounds ${there} (concert)` : `Concert ${here} · written ${there} for ${lowName(inst)}`)
      + (c.fn ? `\n${fnName[c.fn]} of ${chordSymbol(h.layer, state.names)}${c.guide ? ' · guide tone' : ''}` : '')
      + `\n${regTip[c.register]}`;
    const cls = ['hcell', `r-${c.register}`, c.inScale && 'in', c.tonic && 'tonic', c.blue && 'blue',
      c.fn && 'tone', c.guide && 'guide', lineNote && lineNote.midi === c.midi && 'line'].filter(Boolean).join(' ');
    return `<button class="${cls}" data-m="${c.midi}" title="${esc(tip)}">
      ${c.fn ? `<em>${esc(c.fn)}</em>` : ''}<b>${esc(nm(c))}</b>${state.solfa && c.inScale ? `<i>${esc(syl(c))}</i>` : ''}</button>`;
  };
  $('hgrid').innerHTML = [...rows].sort((a, b) => b[0] - a[0]).map(([r, cols]) =>
    `<div class="hrow"><span class="oct" title="Octave ${r}">${r}</span>${cols.map(cell).join('')}</div>`).join('');

  $('hlegend').innerHTML = (chord
    ? `<span><i class="sw tonic"></i>root</span><span><i class="sw tone"></i>chord tone</span><span><i class="sw guide"></i>guide tone (3rd, 7th)</span>
       ${lineNote ? '<span><i class="sw line"></i>guide-tone line</span>' : ''}<span><i class="sw in"></i>fits the chord</span>`
    : `<span><i class="sw tonic"></i>tonic</span><span><i class="sw in"></i>in the scale</span>
       ${h.scale.blue ? '<span><i class="sw blue"></i>blue note</span>' : ''}`)
    + `<span class="sep"></span>
      ${fam(h.inst).registers.map((r) => `<span title="${esc(r.tip)}"><i class="bar r-${r.id}"></i>${esc(r.tip.split(':')[0])}${r.id === 'low' ? '' : ` · ${esc(r.tip.split(': ')[1])}`}</span>`).join('')}
      <span class="hint">Click a chord to see its notes · click a note to hear it (concert pitch) · Space plays along</span>`;
}

// ------------------------------------------------------------ staff

/** The focus staff (the scale, or the chord's tones as an arpeggio) and the
 *  progression as a one-line lead sheet, in the pitch shown. Tenor and
 *  baritone use bass clef in concert pitch, where their sound sits. */
function renderStaves(h, p, chord, nm, syl) {
  if (state.show === 'grid') return;
  const { clef, rows, focus, lead } = buildStaves(h, p, chord, nm, syl);
  focus.strip = state.strip && hasFingering();
  // Fixed height (ledger room from A3 to E6 in treble) and, for the focus
  // staff, the width of a full octave with a 7-accidental key signature, so
  // the boxes keep their size as the scale, chord or key changes.
  const noteW = focus.strip ? stripNote().w : STAFF.noteW;
  focus.minWidth = 8 + STAFF.clefW + 7 * STAFF.sigW + 8 + STAFF.barPad + 8 * noteW + 2 * STAFF.accW;
  focus.panel = 'scale';
  focus.zoom = SCALE_SIZES[state.scaleSize] ?? 1;
  lead.panel = 'lead';
  const sizes = sizeSeg('scaleSize', 'Size of the scale staff');
  $('hstaves').innerHTML = [focus, lead].map((s) => {
    if (state.folded[s.panel]) return `<div class="staffbox folded">${panelHead(s.panel, s.title)}</div>`;
    const g = layoutStaff({ clef, sig: s.sig, bars: s.bars, labels: rows, noteW: s.strip ? noteW : undefined,
      span: [-3, 12], minWidth: s.minWidth ?? 0 });
    return `<div class="staffbox">${panelHead(s.panel, s.title, s.panel === 'scale' ? sizes : '')}${staffSvg(g, s.current, s.strip, s.zoom, s.panel === 'lead')}</div>`;
  }).join('');
}

/** Zoom per size step (S M L) for the scale staff and the fingering panel. */
const SCALE_SIZES = { 1: 1, 2: 1.3, 3: 1.6 };

/** S M L buttons for a box title, bound to a state key (`scaleSize`, `fingerSize`). */
const sizeSeg = (key, tip) => `<span class="psize" title="${esc(tip)}">${[1, 2, 3].map((v) =>
  `<button data-size="${v}" data-key="${key}" class="${state[key] === v ? 'on' : ''}">${'SML'[v - 1]}</button>`).join('')}</span>`;

/** A sax box's title: click folds the box to just this line. */
const panelHead = (id, title, extra = '') =>
  `<h4 class="phead"><button class="pfold" data-panel="${id}" title="${state.folded[id] ? 'Show' : 'Hide'} this panel">
    <span class="caret">${state.folded[id] ? '▸' : '▾'}</span>${esc(title)}</button>${extra}</h4>`;

/** Bass clef: always for bass-clef parts (trombone), else concert pitch of low instruments. */
const bassStaff = (inst) => !!inst.bassClef || (state.pitch === 'concert' && !!inst.bassConcert);

/** The staves' content (shared by the view and the practice sheet): clef,
 *  rows of text under the notes, the focus staff and the lead sheet. */
function buildStaves(h, p, chord, nm, syl, { guide = state.guideLine, current = hornFocus } = {}) {
  const clef = bassStaff(h.inst) ? 'bass' : 'treble';
  const mid = clef === 'bass' ? 50 : 71; // middle line: D3 / B4
  const top = h.cells.at(-1).midi, bottom = h.cells[0].midi;
  const keySig = keySignature(h.key, h.mode.id);
  // The lead sheet's syllables are always relative to the key's tonic.
  const keySyl = (n) => solfa(n, h.keyTonic, { minor: h.mode.tonic !== 'I', la: state.minorDo === 'la' });
  const texts = (n, s = syl) => (state.underNames ? [nm(n), ...(state.solfa ? [s(n)] : [])] : []);
  const rows = state.underNames ? (state.solfa ? 2 : 1) : 0;
  const toNote = (c, cls) => ({ letter: c.letter, acc: c.acc, octave: c.octave, midi: c.midi, sound: c.sound,
    written: c.sound + h.inst.shift, cls, texts: texts(c) });

  // Focus staff: one octave from the root/tonic nearest the middle of the staff.
  const { lo, root: t } = octaveWindow(h, mid);
  let focus;
  if (!chord) {
    const s = h.scale;
    const sig = s.id === 'mode' ? keySig : keySignature(h.tonic, s.minor ? 'aeolian' : 'ionian');
    const notes = h.cells.filter((c) => c.inScale && c.midi >= lo && c.midi <= lo + 12)
      .map((c) => toNote(c, [c.tonic && 'tonic', c.blue && 'blue'].filter(Boolean).join(' ')));
    focus = { title: 'Scale', sig, bars: [{ notes }] };
  } else {
    // Chord tones upward from the root, each on the next note above the last;
    // on a short range (ocarina) a tone past the top goes an octave down.
    const notes = [];
    let at = t.midi - 1;
    for (const tone of h.layer.tones) {
      at += 1 + mod12(tone.pc - (at + 1));
      const c = h.cells.find((x) => x.midi === at) ?? h.cells.find((x) => x.midi === at - 12);
      if (c) notes.push(toNote(c, [tone.fn === 'R' && 'tonic', tone.guide && 'guide'].filter(Boolean).join(' ')));
    }
    notes.sort((a, b) => a.midi - b.midi);
    focus = { title: `Over ${chordSymbol(h.layer, state.names)}`, sig: keySig, bars: [{ label: chordSymbol(h.layer, state.names), notes }] };
  }

  // Lead sheet: one bar per chord, the guide-tone line or else the roots.
  const lead = {
    title: guide ? 'Progression · guide-tone line' : 'Progression · roots',
    sig: keySig,
    bars: p.layers.map((l, i) => {
      const n = guide ? p.line[i] : (() => {
        const shown = state.pitch === 'written' ? h.inst.shift : 0;
        // Roots in the octave from F4 (sax) / C5 (ocarina, whose range starts at A4), written.
        const lo = h.inst.family !== 'sax' ? fam(h.inst).line[0] - h.inst.shift + shown : mid - 6;
        const m = lo + mod12(l.root.pc - lo);
        return { ...l.root, midi: m, sound: m - shown };
      })();
      const note = { letter: n.letter, acc: n.acc, octave: octaveOf(n.midi, n.acc), midi: n.midi, sound: n.sound,
        cls: guide ? 'line' : 'tonic', texts: texts(n, keySyl) };
      return { label: chordSymbol(l, state.names), notes: n.midi >= bottom && n.midi <= top ? [note] : [] };
    }),
    current,
  };
  return { clef, rows, focus, lead };
}

// ------------------------------------------------------------ practice sheet

/** Fills #printsheet with a one-page sheet for the current settings and
 *  opens the print dialog (which also offers "Save as PDF"). */
function printSheet() {
  const p = hornProgression();
  const h = hornModel(), inst = h.inst, written = state.pitch === 'written';
  const nm = (n) => formatNote(n.letter, n.acc, state.names);
  const la = state.minorDo === 'la';
  const sylFor = (hh, chord) => (n) => (chord
    ? solfa(n, hh.keyTonic, { minor: hh.mode.tonic !== 'I', la })
    : solfa(n, hh.tonic, { minor: hh.minor, la }));
  const svg = (s, clef, rows, strip = false) =>
    staffSvg(layoutStaff({ clef, sig: s.sig, bars: s.bars, labels: rows, noteW: strip ? stripNote().w : undefined }), null, strip);

  const base = buildStaves(h, p, null, nm, sylFor(h, null), { guide: true, current: null });
  const scaleTitle = `${nm(h.tonic)} ${h.scale.id === 'mode' ? modeLabel(h.mode) : h.scale.name.toLowerCase()}`;
  const chords = p.chords.map((c) => {
    const hc = hornModel(c), l = hc.layer, sym = chordSymbol(l, state.names);
    const s = buildStaves(hc, p, c, nm, sylFor(hc, c), { guide: true, current: null });
    s.focus.bars[0].label = null; // the box title already names the chord
    const guide = [l.third, l.seventh].filter((t, i, a) => a.indexOf(t) === i).map((t) => `${nm(t)} (${fnName[t.fn]})`).join(' · ');
    const change = l.changes.length ? `changes ${l.changes.map((x) => `${nm(x.from)} → ${nm(x.to)}`).join(', ')}` : 'the key’s own notes';
    return `<div class="ps-chord"><div class="ps-ch"><b>${esc(sym)}</b> <small>${esc(c.roman)}</small></div>
      ${svg(s.focus, s.clef, s.rows)}
      <div class="ps-cap">Guide tones: ${esc(guide)}<br>${esc(`${nm(l.root)} ${l.scaleMode ? l.scaleMode.name : 'scale'}`)} — ${esc(change)}</div></div>`;
  }).join('');

  let sheet = $('printsheet');
  if (!sheet) { sheet = document.createElement('div'); sheet.id = 'printsheet'; document.body.appendChild(sheet); }
  sheet.innerHTML = `
    <header>
      <h1>${esc(instTitle(inst))} — ${esc(nm(h.key))} ${esc(modeLabel(h.mode))} <span>(${written ? 'written' : 'concert'})</span></h1>
      <p>${written ? `Concert ${esc(nm(h.otherKey))} ${esc(h.mode.name)}` : `Written ${esc(nm(h.otherKey))} ${esc(h.mode.name)} for ${esc(lowName(inst))}`}
        · Progression: ${esc(p.b.mood)} — ${esc(p.b.name)}</p>
    </header>
    <section><h2>Scale · ${esc(scaleTitle)}</h2>${svg(base.focus, base.clef, base.rows, hasFingering())}</section>
    <section><h2>Chords · tones to aim for</h2><div class="ps-chords${p.chords.length > 6 ? ' dense' : ''}">${chords}</div></section>
    <section><h2>Lead sheet · guide-tone line</h2>${svg(base.lead, base.clef, base.rows)}</section>
    <footer>Chordfinder</footer>`;

  // WKWebView (macOS) ignores window.print(); the app asks the window instead.
  const tauri = window.__TAURI__?.core;
  if (tauri && /Mac/.test(navigator.userAgent)) tauri.invoke('print_page').catch((e) => console.error(e));
  else window.print();
}

// ------------------------------------------------------------ fingering

// The note the fingering panel shows (displayed MIDI), null = the tonic.
let fingerMidi = null;

/** A fingering diagram in the chosen layout (`state.fingerLayout`): pressed
 *  keys filled. Full size has key names as tooltips and the hand labels. */
function fingerSvg(keys, { scale = 1, full = false, half = [] } = {}) {
  const f = currentInst().family;
  if (f === 'ocarina') return holeSvg(ocModel(state.ocModel).diagram, holesOf(state.ocModel), keys, { scale, full, half });
  if (f === 'recorder') return holeSvg(REC_DIAGRAM, REC_HOLES, keys, { scale, full, half });
  if (f === 'brass') return valveSvg(keys, { scale, full });
  if (f === 'trombone') return slideSvg(keys, { scale, full });
  if (f === 'kalimba') return tineSvg(keys, { scale, full });
  if (f === 'harmonica') return harpSvg(keys, { scale, full });
  if (f === 'whistle') return holeSvg(WH_DIAGRAM, WH_HOLES, keys, { scale, full, half });
  if (f === 'flute') return holeSvg(FL_DIAGRAM, FL_HOLES, keys, { scale, full, half });
  if (f === 'clarinet') return holeSvg(CL_DIAGRAM, CL_HOLES, keys, { scale, full, half });
  const on = new Set(keys), lay = layoutById(state.fingerLayout);
  const shapes = KEYS.map((k) => {
    const s = lay.keys[k.id], a = `class="fk${on.has(k.id) ? ' on' : ''}"`;
    const t = full ? `<title>${esc(k.name)}</title>` : '';
    if (s.c) return `<circle ${a} cx="${s.c[0]}" cy="${s.c[1]}" r="${s.c[2]}">${t}</circle>`;
    if (s.e) return `<ellipse ${a} cx="${s.e[0]}" cy="${s.e[1]}" rx="${s.e[2]}" ry="${s.e[3]}">${t}</ellipse>`;
    if (s.r) return `<rect ${a} x="${s.r[0]}" y="${s.r[1]}" width="${s.r[2]}" height="${s.r[3]}" rx="${s.r[4] ?? 0}">${t}</rect>`;
    return `<path ${a} d="${s.p}">${t}</path>`;
  }).join('');
  const deco = lay.deco.map(([x1, y1, x2, y2, cls]) => `<line class="${cls}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`).join('')
    + (full ? lay.hands.map(([x, y], i) => `<text class="fhand" x="${x}" y="${y}">${'LR'[i]}</text>`).join('') : '');
  return `<g transform="scale(${scale})">${deco}${shapes}</g>`;
}

/** Valve brass (side view): pressed valve buttons filled and pushed down. */
function valveSvg(keys, { scale = 1, full = false } = {}) {
  const d = brassDiagram(), on = new Set(keys);
  const valves = [VALVE_T, ...VALVES4].filter((v) => d.valves[v.id]).map((v, i) => {
    const [cx, cy, r] = d.valves[v.id], down = on.has(v.id) ? 5 : 0;
    const [x, y1, y2] = d.stems[i];
    return `<line class="vstem" x1="${x}" y1="${y1 + down}" x2="${x}" y2="${y2}"/>`
      + `<circle class="fk${down ? ' on' : ''}" cx="${cx}" cy="${cy + down}" r="${r}">${full ? `<title>${esc(v.name)}</title>` : ''}</circle>`
      + `<text class="vnum${down ? ' on' : ''}" x="${cx}" y="${cy + down + 4}">${v.label ?? v.id.slice(1)}</text>`;
  }).join('');
  return `<g transform="scale(${scale})"><path class="obody" d="${d.body}"/><path class="vcase" d="${d.deco}"/>${valves}</g>`;
}

/** Kalimba (17 tines, longest in the middle): the tine to pluck filled,
 *  number tabs under the bridge. */
function tineSvg(keys, { scale = 1, full = false } = {}) {
  const d = KAL_DIAGRAM, on = new Set(keys);
  const tines = KAL_TINES.map((t) => `<rect class="fk${on.has(t.id) ? ' on' : ''}" x="${t.x}" y="${d.bridge - t.len}" width="7.5" height="${t.len + 6}" rx="3">${full ? `<title>${esc(`${t.tab} · ${OPEN_NAMES[t.midi % 12]}${Math.floor(t.midi / 12) - 1}`)}</title>` : ''}</rect>`).join('');
  const tabs = full ? KAL_TINES.map((t) => `<text class="ktab${on.has(t.id) ? ' on' : ''}" x="${t.x + 3.75}" y="${d.h - 4}">${t.tab}</text>`).join('') : '';
  return `<g transform="scale(${scale})"><rect class="obody" x="3" y="${d.top}" width="${d.w - 6}" height="${d.bridge + 10 - d.top}" rx="10"/>`
    + `<path class="vstem" d="M8 ${d.bridge} H${d.w - 8}"/>${tines}${tabs}</g>`;
}

/** Harmonica (front): ten holes; the played one filled, an arrow up for
 *  blow / down for draw, a tick per half step bent, a ring for overblows. */
function harpSvg(keys, { scale = 1, full = false } = {}) {
  const d = HARP_DIAGRAM, hole = +(keys[0] ?? '').slice(1) || 0, dir = keys[1];
  const bend = +(keys.find((k) => /^b\d$/.test(k)) ?? 'b0').slice(1), over = keys.includes('over');
  const holes = Array.from({ length: 10 }, (_, i) => {
    const x = d.x(i + 1), on = i + 1 === hole;
    return `<rect class="fk${on ? ' on' : ''}" x="${x - 6}" y="${d.y - 7}" width="12" height="14" rx="2"/>`
      + (full ? `<text class="ktab${on ? ' on' : ''}" x="${x}" y="${d.y - 14}">${i + 1}</text>` : '');
  }).join('');
  let mark = '';
  if (hole) {
    const x = d.x(hole), up = dir === 'blow', y = up ? d.y + 12 : d.y + 12;
    // Arrow under the hole: up = blow (breathe out), down = draw (breathe in).
    mark = up ? `<path class="fk on" d="M${x} ${y} l7 12 h-14 Z"/>` : `<path class="fk on" d="M${x} ${y + 12} l7 -12 h-14 Z"/>`;
    for (let k = 0; k < bend; k++) mark += `<path class="vstem" d="M${x + 10 + k * 5} ${y + 2} v10"/>`;
    if (over) mark += `<circle class="fk on" cx="${x + 12}" cy="${y + 6}" r="3.5"/>`;
    if (full) mark += `<text class="ktab on" x="${x}" y="${d.h - 2}">${dir}${bend ? `, bent ${bend}` : ''}${over ? ' (over)' : ''}</text>`;
  }
  return `<g transform="scale(${scale})"><rect class="obody" x="3" y="${d.y - 12}" width="${d.w - 6}" height="24" rx="5"/>${holes}${mark}</g>`;
}

/** Trombone (side view): the slide drawn out to the position; stops 1–7. */
function slideSvg(keys, { scale = 1, full = false } = {}) {
  const d = SLIDE_DIAGRAM, n = +(keys[0] ?? 'p1').slice(1), x = d.x(n), y = d.y;
  const stops = POSITIONS.map((p) => {
    const cx = d.x(p.n), on = p.n === n;
    return `<circle class="fk${on ? ' on' : ''}" cx="${cx}" cy="${y + 26}" r="9">${full ? `<title>${esc(p.name)}</title>` : ''}</circle>`
      + `<text class="vnum${on ? ' on' : ''}" x="${cx}" y="${y + 30}">${p.n}</text>`;
  }).join('');
  // Inner slide from the mouthpiece; the outer slide (U bend at its end) pulled out to stop n.
  return `<g transform="scale(${scale})">`
    + `<path class="vstem" d="M8 ${y - 12} H${x} M8 ${y + 4} H${x}"/>`
    + `<rect class="obody" x="${x - 24}" y="${y - 18}" width="34" height="28" rx="10"/>`
    + `<circle class="fk on" cx="8" cy="${y - 4}" r="4"/>`
    + `${stops}</g>`;
}

/** Hole or key diagram (ocarina, recorder, whistle, flute): closed holes filled, holes underneath
 *  (thumbs; `d.under`, else ids ending in T) dashed. */
function holeSvg(d, holeList, keys, { scale = 1, full = false, half = [] } = {}) {
  const on = new Set(keys), halves = new Set(half);
  const holes = holeList.map((k) => {
    const e = d.holes[k.id], [cx, cy, r] = e;
    const under = d.under ? d.under.includes(k.id) : k.id.endsWith('T');
    const cls = `fk${on.has(k.id) ? ' on' : ''}${under ? ' under' : ''}`;
    // [x, y, w, h] = a lever or pad (flute), drawn as a rounded bar.
    if (e.length === 4) return `<rect class="${cls}" x="${e[0]}" y="${e[1]}" width="${e[2]}" height="${e[3]}" rx="3">${full ? `<title>${esc(k.name)}</title>` : ''}</rect>`;
    const tip = full ? `<title>${esc(k.name)}${halves.has(k.id) ? ' · half covered' : ''}</title>` : '';
    // Half covered: the left half filled.
    const fill = halves.has(k.id) ? `<path class="fhalf" d="M${cx} ${cy - r} A${r} ${r} 0 0 0 ${cx} ${cy + r} Z"/>` : '';
    return `<circle class="${cls}" cx="${cx}" cy="${cy}" r="${r}">${tip}</circle>${fill}`;
  }).join('');
  const labels = full
    ? d.hands.map(([x, y, t]) => `<text class="fhand" x="${x}" y="${y}">${t}</text>`).join('')
      + (d.caption ? `<text class="fcap" x="${d.caption[0]}" y="${d.caption[1]}">${d.caption[2]}</text>` : '') : '';
  const deco = d.deco ? `<path class="obody" d="${d.deco}"/>` : '';
  return `<g transform="scale(${scale})"><path class="obody" d="${d.body}"/>${deco}${labels}${holes}</g>`;
}

/** The fingering chart of the current family: diagram size and fingerings
 *  by written MIDI. */
const fingerDiag = () => ({ ocarina: () => ocModel(state.ocModel).diagram, recorder: () => REC_DIAGRAM, brass: brassDiagram, trombone: () => SLIDE_DIAGRAM, kalimba: () => KAL_DIAGRAM, harmonica: () => HARP_DIAGRAM, whistle: () => WH_DIAGRAM, flute: () => FL_DIAGRAM, clarinet: () => CL_DIAGRAM }[currentInst().family]?.() ?? DIAGRAM);
/** Valve diagram of the current brass instrument (3 valves, 4 valves, or the double horn's thumb + 3). */
const brassDiagram = () => valveChart(currentInst()).diagram;
const fingersFor = (written) => {
  const inst = currentInst();
  if (inst.family === 'ocarina') return ocFingerings(written, state.ocModel);
  if (inst.family === 'recorder') return recFingerings(written, state.recModel, inst.fing ?? 0);
  if (inst.family === 'brass') return valveChart(inst).fingerings(written);
  if (inst.family === 'trombone') return tromboneFingerings(written - inst.shift);
  if (inst.family === 'kalimba') return kalimbaFingerings(written);
  if (inst.family === 'harmonica') return harpFingerings(written);
  if (inst.family === 'whistle') return whistleFingerings(written);
  if (inst.family === 'flute') return fluteFingerings(written, inst.low);
  if (inst.family === 'clarinet') return clarinetFingerings(written);
  return fingeringsFor(written);
};
/** The fingering panel's title: a kalimba shows which tine, not a fingering. */
const fingerTitle = () => (currentInst().family === 'kalimba' ? 'Tine' : 'Fingering');
/** Voices have no fingering chart: no panel, no strip. */
const hasFingering = () => currentInst().family !== 'voice';
/** Width per note and diagram scale of the fingering strip under the staff. */
const stripNote = () => ({ ocarina: { w: 76, sc: 0.36 }, brass: { w: 58, sc: 0.27 }, kalimba: { w: 58, sc: 0.27 }, harmonica: { w: 58, sc: 0.27 }, trombone: { w: 58, sc: 0.27 }, flute: { w: 58, sc: 0.235 } }[currentInst().family] ?? { w: 48, sc: 0.42 });

/** Fingering panel for `fingerMidi`: big diagram, the note in both pitches,
 *  register, and the common alternates. */
function renderFinger() {
  const el = $('hfinger');
  if (!el) return;
  el.hidden = !hasFingering();
  if (el.hidden) return;
  el.classList.toggle('folded', !!state.folded.finger);
  el.classList.toggle('oc', fingerDiag().w > 150); // wide, low diagrams (ocarina, brass)
  el.style.setProperty('--fz', SCALE_SIZES[state.fingerSize] ?? 1);
  if (state.folded.finger) { el.innerHTML = panelHead('finger', fingerTitle()); return; }
  const chord = hornFocus === null ? null : hornProgression().chords[hornFocus];
  const h = hornModel(chord), inst = h.inst, written = state.pitch === 'written';
  const shown = written ? inst.shift : 0;
  const mid = fam(inst).fingerAt - inst.shift + shown; // around written G4 (sax) / G5 (ocarina)
  const cell = h.cells.find((c) => c.midi === fingerMidi)
    ?? h.cells.filter((c) => c.tonic).sort((a, b) => Math.abs(a.midi - mid) - Math.abs(b.midi - mid))[0];
  const w = cell.sound + inst.shift;
  // A kalimba is diatonic: a note off its tines has no fingering.
  const [main = { keys: [], half: [], tip: null, none: true }, ...alts] = fingersFor(w);
  const D = fingerDiag(), oc = D.w > 150, holed = inst.family !== 'sax', brass = inst.family === 'brass';
  const nm = (l, a) => formatNote(l, a, state.names);
  const here = `${nm(cell.letter, cell.acc)}${cell.octave}`, there = `${nm(cell.other.letter, cell.other.acc)}${cell.other.octave}`;
  const reg = fam(inst).registers.find((r) => r.id === cell.register);
  el.innerHTML = `${panelHead('finger', fingerTitle(), sizeSeg('fingerSize', 'Size of the fingering panel'))}
    <div class="fmain${oc ? ' oc' : ''}">
      <svg class="fdiag" width="${D.w}" height="${D.h}" viewBox="0 0 ${D.w} ${D.h}">${fingerSvg(main.keys, { full: true, half: main.half })}</svg>
      <div class="finfo">
        <b>${esc(written ? here : there)}</b>
        <span>${!inst.shift ? 'sounds as written' : written ? `written · sounds ${esc(there)}` : `written · sounds ${esc(here)} (concert)`}</span>
        <span class="freg">${esc(reg.tip)}</span>
        ${main.none ? `<span class="freg fwrap">Not on the kalimba: its tines are tuned to C major. Retune a tine, or pick a key that fits.</span>`
          : main.keys.length ? '' : `<span class="freg">${brass ? 'Open: no valves' : `All ${holed ? 'holes' : 'keys'} open`}</span>`}
        ${(inst.family === 'kalimba' || inst.family === 'harmonica') && main.tip ? `<span class="freg fwrap">${esc(main.tip)}</span>` : ''}
        ${brass ? brassHint(w, main, cell, h, shown) : ''}
        ${inst.family === 'trombone' ? slideHint(w, main, h, shown) : ''}
        ${alts.length ? `<div class="falts">${alts.map((a) => `<div class="falt" title="${esc(a.tip)}">
          <svg width="${D.w * 0.45}" height="${D.h * 0.45}">${fingerSvg(a.keys, { scale: 0.45 })}</svg>
          <small>${esc(a.name)}</small></div>`).join('')}</div>` : ''}
      </div>
    </div>`;
}

/** Brass: the slide tip, and the other notes on the same valves (the lips
 *  choose among them), named in the shown pitch. */
function brassHint(w, main, cell, h, shown) {
  const inst = h.inst, chart = valveChart(inst);
  const others = chart.same(w).filter((m) => m !== w);
  const nameOf = (m) => {
    const c = h.cells.find((x) => x.midi === m - inst.shift + shown);
    return c ? `${formatNote(c.letter, c.acc, state.names)}${c.octave}` : '';
  };
  const p = chart.partial(w, main.keys);
  return (main.tip ? `<span class="freg fwrap">${esc(main.tip)}</span>` : '')
    + (others.length ? `<span class="freg fwrap" title="${p ? `On the open note ${esc(nameOf(p))}, lowered by the valves` : ''}">Same valves: ${others.map(nameOf).filter(Boolean).map(esc).join(' · ')} — your lips pick the note</span>` : '');
}

/** Trombone: the position's tip, and the other notes in the same position. */
function slideHint(w, main, h, shown) {
  const inst = h.inst, n = +main.keys[0].slice(1);
  const others = samePosition(w - inst.shift, n).map((m) => h.cells.find((x) => x.midi === m + shown))
    .filter(Boolean).map((c) => `${formatNote(c.letter, c.acc, state.names)}${c.octave}`);
  return `<span class="freg">${esc(POSITIONS[n - 1].name)}</span>`
    + (main.tip ? `<span class="freg fwrap">${esc(main.tip)}</span>` : '')
    + (others.length ? `<span class="freg fwrap">Same position: ${others.map(esc).join(' · ')} — your lips pick the note</span>` : '');
}

const mod12 = (n) => ((n % 12) + 12) % 12;

/** The clef glyph of a laid-out staff (sizes and offsets tuned by eye for Segoe UI Symbol). */
function clefSvg(g) {
  const [topLine, , midLine, , botLine] = g.lines;
  if (g.clef.id === 'treble') return `<text class="sclef" x="6" y="${botLine + g.half * 2.6}" style="font-size:${g.half * 15}px">${g.clef.glyph}</text>`;
  if (g.clef.id === 'alto') return `<text class="sclef" x="7" y="${midLine + g.half * 4.3}" style="font-size:${g.half * 8.6}px">${g.clef.glyph}</text>`;
  return `<text class="sclef" x="8" y="${topLine + g.half * 6.2}" style="font-size:${g.half * 8.6}px">${g.clef.glyph}</text>`;
}

/** SVG for a laid-out staff; `current` highlights that bar; `strip` adds a
 *  small fingering chart under each note. */
function staffSvg(g, current = null, strip = false, zoom = 1, clickBars = false) {
  const { sc } = stripNote(), D = fingerDiag(), stripY = g.height + 4;
  const extra = strip ? D.h * sc + 8 : 0;
  const x0 = 4, x1 = g.width - 2;
  const [topLine, , , , botLine] = g.lines;
  const hl = current !== null && g.barBoxes[current]
    ? `<rect class="sbar-on" x="${g.barBoxes[current].x + 2}" y="${topLine - 22}" width="${g.barBoxes[current].w - 4}" height="${botLine - topLine + 30}" rx="6"/>` : '';
  const lines = g.lines.map((y) => `<line class="sline" x1="${x0}" y1="${y}" x2="${x1}" y2="${y}"/>`).join('');
  const clef = clefSvg(g);
  const sig = g.sigGlyphs.map((s) => `<text class="sacc" x="${s.x}" y="${s.y}">${s.glyph}</text>`).join('');
  const bars = g.barlines.map((x, i) => (i === g.barlines.length - 1
    ? `<line class="sline" x1="${x - 4}" y1="${topLine}" x2="${x - 4}" y2="${botLine}"/><line class="sline thick" x1="${x}" y1="${topLine}" x2="${x}" y2="${botLine}"/>`
    : `<line class="sline" x1="${x}" y1="${topLine}" x2="${x}" y2="${botLine}"/>`)).join('');
  const labels = g.barBoxes.map((b, i) => (b.label ? `<text class="slabel${clickBars ? ' click' : ''}" ${clickBars ? `data-bar="${i}" ` : ''}x="${b.x + 16}" y="${Math.min(14, topLine - 14)}">${esc(b.label)}</text>` : '')).join('');
  const hits = clickBars ? barHits(g, 0, g.height) : '';
  const notes = g.notes.map((n) => `<g class="snote ${n.cls}" data-m="${n.midi}" data-snd="${n.sound}">
      ${n.ledgers.map((y) => `<line class="sledger" x1="${n.x - 11}" y1="${y}" x2="${n.x + 11}" y2="${y}"/>`).join('')}
      ${n.acc ? `<text class="sacc" x="${n.accX}" y="${n.y}">${n.acc}</text>` : ''}
      <ellipse class="shead" cx="${n.x}" cy="${n.y}" rx="6.6" ry="4.6" transform="rotate(-20 ${n.x} ${n.y})"/>
      <rect class="shit" x="${n.x - 12}" y="${n.y - 9}" width="24" height="18"/>
      ${n.texts.map((t, i) => `<text class="stext${i ? ' syl' : ''}" x="${n.x}" y="${g.textY + i * 14}">${esc(t)}</text>`).join('')}</g>`).join('');
  const minis = strip ? g.notes.map((n) => {
    const fing = fingersFor(n.written)[0];
    return fing ? `<g class="fmini" data-m="${n.midi}" transform="translate(${n.x - (D.w * sc) / 2} ${stripY})">${fingerSvg(fing.keys, { scale: sc, half: fing.half })}</g>` : '';
  }).join('') : '';
  const H = g.height + extra;
  return `<svg class="staff" width="${g.width * zoom}" height="${H * zoom}" viewBox="0 0 ${g.width} ${H}">${hl}${hits}${lines}${clef}${sig}${bars}${labels}${notes}${minis}</svg>`;
}

/** Shows a note's fingering (displayed MIDI) without re-rendering the rest. */
function showFinger(midi) {
  if (midi === fingerMidi) return;
  fingerMidi = midi;
  renderFinger();
}

// Whether the header's Options panel is open (kept across re-renders).
let optsOpen = false;

/** A click on a segmented control bound to a state key (see `seg`). */
function segClick(e) {
  const opt = e.target.closest('[data-set] [data-v]');
  if (!opt) return false;
  const key = opt.parentElement.dataset.set, v = opt.dataset.v;
  update({ [key]: v === 'true' ? true : v === 'false' ? false : /^\d+$/.test(v) ? +v : v });
  return true;
}

function wireHorn() {
  $('saxbar').onclick = (e) => {
    if (e.target.closest('#hoptbtn')) { optsOpen = !optsOpen; renderHorn(); return; }
    segClick(e);
  };
  // A click anywhere outside closes the Options panel.
  document.addEventListener('mousedown', (e) => {
    if (optsOpen && !e.target.closest('.hoptwrap')) { optsOpen = false; renderHorn(); }
  });
  // Hovering a note in the grid or on a staff shows its fingering.
  $('horn').onmouseover = (e) => {
    const n = e.target.closest('.hcell[data-m], .snote[data-m], .fmini[data-m]');
    if (n) showFinger(+n.dataset.m);
  };
  $('horn').onclick = (e) => {
    if (segClick(e)) return;
    // Panel fold / scale size: layout only, so playback keeps going.
    const fold = e.target.closest('[data-panel]');
    if (fold) {
      state.folded = { ...state.folded, [fold.dataset.panel]: !state.folded[fold.dataset.panel] };
      save();
      return renderFocus();
    }
    const size = e.target.closest('[data-size]');
    if (size) { state[size.dataset.key] = +size.dataset.size; save(); return renderFocus(); }
    if (e.target.closest('#hplay')) return linePlaying ? stopHorn() : playScale();
    if (e.target.closest('#hmic')) return micOn() ? micOff() : micStart();
    if (e.target.closest('#hprint')) return printSheet();
    if (e.target.closest('#hexer')) return exercise ? endExercise(false) : startExercise();
    if (e.target.closest('#halong')) return alongPlaying ? stopHorn() : playAlongNow();
    const bar = e.target.closest('[data-bar]');
    if (bar) return hornAt(+bar.dataset.bar);
    const ch = e.target.closest('[data-ci]');
    if (ch?.dataset.scale) {
      // A scale chip: show that scale (switching type if needed).
      if (!alongPlaying) stopHorn();
      hornFocus = null;
      if (ch.dataset.scale !== state.hornScale) update({ hornScale: ch.dataset.scale });
      else renderFocus();
      return;
    }
    if (ch) {
      const i = +ch.dataset.ci;
      if (alongPlaying && i >= 0 && !ch.classList.contains('hln')) return playAlongNow(i, false);
      if (!alongPlaying) stopHorn();
      hornFocus = i < 0 ? null : i;
      renderFocus();
      if (i >= 0 && !alongPlaying) {
        if (ch.classList.contains('hln')) playNote(hornProgression().line[i].sound);
        else playChord(hornProgression().chords[i]);
      }
      return;
    }
    const c = e.target.closest('.hcell[data-m]');
    if (c) return flashNote(+c.dataset.m);
    const sn = e.target.closest('.snote');
    if (sn) {
      if (linePlaying) stopHorn();
      playNote(+sn.dataset.snd);
      sn.classList.add('playing');
      setTimeout(() => sn.classList.remove('playing'), 450);
      return;
    }
    const n = e.target.closest('.hnote');
    if (n) {
      // That note just above the lowest root/tonic in range.
      const cells = hornModel(hornFocus === null ? null : hornProgression().chords[hornFocus]).cells;
      const low = cells.find((x) => x.tonic).midi;
      const cell = cells.find((x) => x.pc === +n.dataset.pc && x.midi >= low);
      if (cell) flashNote(cell.midi);
    }
  };
}

/** Plays one cell's note and lights it up briefly. */
function flashNote(midi) {
  const el = $('hgrid').querySelector(`.hcell[data-m="${midi}"]`);
  if (!el) return;
  if (linePlaying) stopHorn();
  const shift = state.pitch === 'written' ? hornModel().inst.shift : 0;
  playNote(midi - shift);
  el.classList.add('playing');
  setTimeout(() => el.classList.remove('playing'), 450);
}

/** The scale from the lowest tonic in range to the highest, and back down.
 *  With one tonic in range (a short ocarina), every scale note in range. */
function scaleRun(h) {
  const tonics = h.cells.filter((c) => c.tonic);
  const [lo, hi] = tonics.length > 1 ? [tonics[0].midi, tonics.at(-1).midi] : [-Infinity, Infinity];
  const up = h.cells.filter((c) => c.inScale && c.midi >= lo && c.midi <= hi);
  return [...up, ...up.slice(0, -1).reverse()];
}

/** The octave the scale staff and Play it back use: from the tonic (root)
 *  nearest `mid` whose octave fits in range. On a short range (ocarina)
 *  where none fits, the top octave of the range, which still holds every
 *  scale note; `root` is then the tonic inside it. */
function octaveWindow(h, mid) {
  const top = h.cells.at(-1).midi;
  const near = (a, b) => Math.abs(a.midi + 6 - mid) - Math.abs(b.midi + 6 - mid);
  const fits = h.cells.filter((c) => c.tonic && c.midi + 12 <= top).sort(near)[0];
  if (fits) return { lo: fits.midi, root: fits };
  return { lo: top - 12, root: h.cells.filter((c) => c.tonic).sort(near)[0] };
}

const midiButton = (id, tip) => `<button class="midi" id="${id}" title="${esc(tip)}">
  <svg width="12" height="12" viewBox="0 0 14 14" aria-hidden="true"><g fill="currentColor"><circle cx="4" cy="3" r="1.3"/><circle cx="10" cy="3" r="1.3"/><circle cx="4" cy="7" r="1.3"/><circle cx="10" cy="7" r="1.3"/><circle cx="4" cy="11" r="1.3"/><circle cx="10" cy="11" r="1.3"/></g></svg>
  MIDI</button>`;

/** The scale as Play scale plays it (eighth notes), in sounding pitch. */
function scaleMidi() {
  const h = hornModel();
  const title = `${formatNote(h.tonic.letter, h.tonic.acc)} ${h.scale.id === 'mode' ? h.mode.name : h.scale.name.toLowerCase()}`;
  const name = midiFileName(title, 'scale', h.inst.name);
  return {
    name,
    bytes: melodyToMidi(scaleRun(h).map((c) => ({ midi: c.sound, beats: 0.5 })),
      { bpm: state.bpm, program: h.inst.gm, name: name.replace(/\.mid$/, '') }),
  };
}

/** The guide-tone line, one note per chord at the play-along length, with
 *  the chords on a second track. Sounding pitch. */
function lineMidi(p) {
  const h = hornModel(), beats = alongBeats(p.chords.length);
  const name = midiFileName(`${model.s.key.name} ${h.mode.name}`, p.b.name, 'guide tones');
  return {
    name,
    bytes: melodyToMidi(p.line.map((n, i) => ({ midi: n.sound, beats: beats[i], marker: p.chords[i].name })),
      { bpm: state.bpm, program: h.inst.gm, name: name.replace(/\.mid$/, ''), chords: p.chords, chordBeats: beats }),
  };
}

/** Up from the lowest tonic in range to the highest, and back down. */
function playScale() {
  stopHorn();
  const h = hornModel();
  const line = scaleRun(h);
  linePlaying = true;
  $('hplay').textContent = '■ Stop';
  playLine(line.map((c) => c.sound), state.bpm, (i) => {
    $('horn').querySelectorAll('.playing').forEach((el) => el.classList.remove('playing'));
    $('horn').querySelectorAll(`.hcell[data-m="${line[i].midi}"], #hstaves .staffbox:first-child .snote[data-m="${line[i].midi}"]`)
      .forEach((el) => el.classList.add('playing'));
    showFinger(line[i].midi);
  }, stopHorn);
}

/** A chord of the progression clicked (chip or staff bar): the playhead.
 *  Playing: jump there at once; else show it and sound it. */
function hornAt(i) {
  if (alongPlaying) return playAlongNow(i, false);
  stopHorn();
  hornFocus = i;
  renderFocus();
  playChord(hornProgression().chords[i]);
}

/** (Count-in, then) the progression on a loop from the playhead (the shown
 *  chord); the grid follows each chord. */
function playAlongNow(startAt = hornFocus ?? 0, countIn = state.countIn) {
  stopHorn();
  const p = hornProgression();
  alongPlaying = true;
  along = { tone: 0, scale: 0, out: 0, lastSince: null };
  lastResults = null;
  const btn = $('halong');
  btn.textContent = '■ Stop';
  playAlong({
    chords: p.chords, beats: alongBeats(p.chords.length), bpm: state.bpm,
    line: state.guideLine ? p.line.map((n) => n.sound) : null, countIn, startAt,
    onCount: (n) => { btn.textContent = `■ ${n + 1}…`; },
    onStep: (i) => {
      btn.textContent = '■ Stop';
      hornFocus = i;
      // With the guide-tone line on, the panel shows the note to play.
      if (state.guideLine) fingerMidi = p.line[i].midi;
      renderFocus(p);
      $('hchords').querySelector(`[data-ci="${i}"]`)?.classList.add('playing');
    },
  });
}

/** Stops the scale or the play-along, keeping the focused chord. */
function stopHorn() {
  stop();
  linePlaying = false;
  alongPlaying = false;
  $('horn').querySelectorAll('.playing').forEach((el) => el.classList.remove('playing'));
  const b = $('hplay');
  if (b) b.textContent = '▶ Play scale';
  const a = $('halong');
  if (a) a.textContent = '▶ Play';
}

// ------------------------------------------------------------ guitar view

let gOptsOpen = false, gPlaying = false, gAlong = false;
// What the neck shows: null = the scale, else a chord of the progression
// (0 = root chord). Follows the backing track while it plays.
let gFocus = null;
// Shapes picked with ◀ ▶, by `${index}:${chord name}` (stale keys are harmless).
let gAlt = {};

/** Whether the fretted instrument strums chord shapes (guitar, ukulele)
 *  rather than playing a bass line. */
const isGuitar = () => !!frettedById(state.fretInst).chords;

const fretModel = (chord = null) => fretboardView({
  instrumentId: state.fretInst, rootPc: state.rootPc, modeId: state.modeId, scaleId: state.hornScale, chord,
});

/** What a note on the neck is labelled with: its name, degree (from the
 *  chord root when a chord is shown) or movable do (Do stays the key's). */
/** A neck spot's label: the finger number in a position on bowed strings
 *  (Labels: Fingers), else the note label. */
function spotLabel(c, v, pos) {
  if (state.fretLabels === 'fingers' && v.inst.fretless) {
    const f = fingerNumber(v.inst, pos ?? fretPositions()[0], c);
    return f === null ? '' : String(f);
  }
  return fretLabel(c.note, v);
}

function fretLabel(n, v) {
  const la = state.minorDo === 'la';
  if (state.fretLabels === 'degrees') return degreeLabel(n, v.tonic);
  if (state.fretLabels === 'solfa') return v.layer
    ? solfa(n, v.keyTonic, { minor: v.mode.tonic !== 'I', la })
    : solfa(n, v.tonic, { minor: v.minor, la });
  return formatNote(n.letter, n.acc, state.names);
}

/** The scale's positions (boxes) for the shown instrument, key and scale. */
const fretPositions = () => scalePositions({
  instrumentId: state.fretInst, rootPc: state.rootPc, modeId: state.modeId, scaleId: state.hornScale,
});
/** The chosen position, or null for the whole neck. */
const currentPosition = () => (state.gPos ? fretPositions()[state.gPos - 1] ?? null : null);

/** The selected progression, with a guitar shape per chord: inside the
 *  chosen position, else the easiest or voice-led ("close together");
 *  a shape picked with ◀ ▶ wins. */
function guitarProgression() {
  const b = selectedBranch();
  const chords = [model.s.tonic, ...b.chords];
  const pos = currentPosition();
  if (!isGuitar()) return { b, chords, pos, alts: null, pick: null, shapes: null };
  const inst = state.fretInst;
  const led = !pos && state.gVoice === 'led' ? voiceLead(chords, inst) : null;
  const alts = led ? led.alts : chords.map((c) => {
    const a = alternates(c, inst);
    if (!pos) return a;
    // The in-position shape joins the list (in neck order) if it isn't there.
    const s = shapeInPosition(c, pos, inst);
    const has = a.list.find((v) => shapeText(v) === shapeText(s));
    const list = has ? a.list : [...a.list, s].sort((x, y) => shapePosition(x) - shapePosition(y));
    return { list, best: list.indexOf(has ?? s) };
  });
  const pick = chords.map((c, i) => Math.min(alts[i].list.length - 1, gAlt[`${i}:${c.name}`] ?? (led ? led.picks[i] : alts[i].best)));
  return { b, chords, pos, alts, pick, shapes: pick.map((p, i) => alts[i].list[p]) };
}

/** Whether a cell lies inside a position's frets on its string. */
const inPosition = (c, pos) => !pos || (c.fret >= pos.range[c.string][0] && c.fret <= pos.range[c.string][1]);

/** Lowest root from the instrument's lowest string up, for the play-along
 *  line of instruments without chord shapes (bass, bowed strings). */
const bassRoot = (c) => { const low = frettedById(state.fretInst).strings[0]; return low + mod(c.pc - low, 12); };

// Neck geometry (SVG units). Frets have equal widths so labels fit everywhere.
const NECK = { left: 30, open: 38, fret: 54, top: 20, gap: 30, right: 12 };
const OPEN_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

/** The neck with the scale (or a chord's chord-scale and tones); `shape`
 *  rings the notes of a guitar shape. */
function neckSvg(v, shape = null, pos = null) {
  const n = v.inst.strings.length, G = NECK;
  const nut = G.left + G.open, end = nut + FRETS * G.fret;
  const W = end + G.right, H = G.top + (n - 1) * G.gap + 36;
  const X = (x) => (state.lefty ? W - x : x);
  const sy = (s) => G.top + (n - 1 - s) * G.gap; // high string on top
  const fx = (f) => (f === 0 ? G.left + G.open / 2 : nut + (f - 0.5) * G.fret);
  // Banjo: the short 5th string starts at its peg on the 5th fret.
  const short = v.inst.short ?? 0;
  const fxs = (s, f) => (short && s === 0 && f === 0 ? nut + short * G.fret - 12 : fx(f));
  const yTop = sy(n - 1), yBot = sy(0), mid = (yTop + yBot) / 2;
  const board = `<rect class="board" x="${Math.min(X(nut), X(end))}" y="${yTop - 8}" width="${end - nut}" height="${yBot - yTop + 16}" rx="3"/>`;
  // Bowed strings: no frets or dots; beginners' finger tapes in 1st position.
  const fretless = !!v.inst.fretless;
  const tapes = (v.inst.tapes ?? []).map((f) => `<line class="tape" x1="${X(fx(f))}" y1="${yTop - 8}" x2="${X(fx(f))}" y2="${yBot + 8}"/>`).join('');
  const inlays = fretless ? tapes : INLAYS.map((f) => (f === 12
    ? [mid - G.gap, mid + G.gap].map((y) => `<circle class="inlay" cx="${X(fx(f))}" cy="${y}" r="5"/>`).join('')
    : `<circle class="inlay" cx="${X(fx(f))}" cy="${mid}" r="5"/>`)).join('');
  const frets = fretless ? '' : Array.from({ length: FRETS }, (_, i) => {
    const x = X(nut + (i + 1) * G.fret);
    return `<line class="fret" x1="${x}" y1="${yTop - 8}" x2="${x}" y2="${yBot + 8}"/>`;
  }).join('');
  const nutLine = `<line class="nut" x1="${X(nut)}" y1="${yTop - 9}" x2="${X(nut)}" y2="${yBot + 9}"/>`;
  const strings = v.inst.strings.map((open, s) =>
    `<line class="str" x1="${X(short && s === 0 ? nut + short * G.fret - 12 : G.left + 6)}" y1="${sy(s)}" x2="${X(end)}" y2="${sy(s)}" style="stroke-width:${(1 + (n - 1 - s) * 0.35).toFixed(2)}"/>`
    + `<text class="sname" x="${X(G.left - 14)}" y="${sy(s)}">${OPEN_NAMES[open % 12]}</text>`).join('');
  const nums = Array.from({ length: FRETS + 1 }, (_, f) =>
    `<text class="fnum${INLAYS.includes(f) ? ' mark' : ''}" x="${X(fx(f))}" y="${yBot + 25}">${f}</text>`).join('');
  const inShape = (c) => shape && shape.frets[c.string] === c.fret;
  const notes = v.strings.flatMap((s) => s.cells.filter((c) => c.note).map((c) => {
    const pass = v.layer && !c.tone;
    const cls = `fnote${c.tonic ? ' tonic' : ''}${c.blue ? ' blue' : ''}${c.tone ? ' tone' : ''}${pass ? ' pass' : ''}${inPosition(c, pos) ? '' : ' out'}`;
    return `<g class="${cls}" data-m="${c.midi}" data-s="${c.string}" data-f="${c.fret}" transform="translate(${X(fxs(c.string, c.fret))} ${sy(c.string)})">`
      + `${inShape(c) ? '<circle class="ring" r="15.5"/>' : ''}<circle r="${pass ? 9.5 : 12}"/><text>${esc(spotLabel(c, v, pos))}</text></g>`;
  })).join('');
  return `<svg class="neck" id="neck" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(v.inst.name)} neck">${board}${inlays}${frets}${nutLine}${strings}${nums}${notes}</svg>`;
}

function renderGuitar() {
  const positions = fretPositions();
  if (state.gPos > positions.length) state.gPos = 0;
  const p = guitarProgression();
  if (gFocus !== null && gFocus >= p.chords.length) gFocus = null;
  const chord = gFocus === null ? null : p.chords[gFocus];
  const v = fretModel(chord);
  const shape = chord && p.shapes ? p.shapes[gFocus] : null;
  const nm = (n) => formatNote(n.letter, n.acc, state.names);
  const solo = v.scale && v.scale.id !== 'mode';
  const keyName = `${nm(v.key)} ${modeLabel(v.mode)}`;
  if (chord) {
    const sm = v.layer.scaleMode;
    $('keyTitle').textContent = `${v.inst.name} — ${chord.name} in ${keyName}`;
    $('keyFeel').textContent = `Chord tones: ${v.layer.tones.map(nm).join(' ')} · scale over it: ${sm ? `${nm(v.tonic)} ${sm.name}` : v.notes.map(nm).join(' ')}`;
  } else {
    $('keyTitle').textContent = solo
      ? `${v.inst.name} — ${nm(v.tonic)} ${v.scale.name.toLowerCase()}`
      : `${v.inst.name} — ${keyName}`;
    $('keyFeel').textContent = `${solo ? `Key: ${nm(v.key)} ${v.mode.name}. ` : ''}Notes: ${v.notes.map(nm).join(' ')} · standard tuning ${v.inst.tuning}`
      + (p.pos ? ` · position ${p.pos.n}: frets ${p.pos.lo}–${p.pos.hi}` : '');
  }
  $('keyFeel').title = $('keyFeel').textContent;

  $('gbar').innerHTML = `
    <div class="hoptwrap">
      <button class="hoptbtn${gOptsOpen ? ' open' : ''}" id="goptbtn" aria-expanded="${gOptsOpen}">Options ▾</button>
      <div class="hopts"${gOptsOpen ? '' : ' hidden'}>
        <div class="hfield"><span>Labels</span>${seg('fretLabels', [['names', 'Names'], ['degrees', '1 2 ♭3', 'Scale degrees (from the chord root when a chord is shown)'], ['solfa', 'Do Re Mi', 'Movable do: Do is the key’s tonic'],
          ...(v.inst.fretless ? [['fingers', '0 1 2 3', 'Finger numbers in the chosen position (position 1 on the whole neck); 0 = open string']] : [])])}</div>
        ${state.fretLabels === 'names' ? `<div class="hfield"><span>Note names</span>${seg('names', [['letters', 'C D E'], ['dutch', 'Cis Bes', 'Dutch: Cis, Bes, Es, As'], ['fixed', 'Do Re Mi', 'Fixed do: Do is always C']])}</div>` : ''}
        ${state.fretLabels === 'solfa' ? `<div class="hfield"><span>Minor keys</span>${seg('minorDo', [['do', 'Do-based', 'Minor tonic is Do (♭3 = Me)'], ['la', 'La-based', 'Minor tonic is La']])}</div>` : ''}
        <div class="hfield"><span>Neck</span>${seg('lefty', [[false, 'Right-handed'], [true, 'Left-handed', 'Mirror the neck: nut on the right']])}</div>
      </div>
    </div>`;

  const branches = model.tree.branches.map((b) =>
    `<option value="${b.id}"${b.id === p.b.id ? ' selected' : ''}>${esc(b.mood)} — ${esc(b.name)}</option>`).join('');
  const scaleChips = SCALES.map((s) => {
    const cls = s.id !== state.hornScale ? '' : gFocus === null ? ' on' : ' sel';
    return `<button class="hchord scalechip${cls}" data-scale="${s.id}" title="Show the ${esc(s.id === 'mode' ? `${v.mode.name} scale` : s.name.toLowerCase())}">${esc(s.id === 'mode' ? v.mode.name : s.short ?? s.name)}</button>`;
  }).join('');
  const chips = p.chords.map((c, i) =>
    `<button class="hchord${i === 0 ? ' root' : ''}${lent(c) ? ' borrowed' : ''}${i === gFocus ? ' on' : ''}" data-gi="${i}" title="${esc(chordTitle(c))}"><b>${esc(c.name)}</b><small>${esc(c.roman)}</small></button>`).join('<span class="arrow">→</span>');
  const ending = p.b.end === 'resolve' ? '<span class="arrow" title="Resolves to the root">↺</span>' : '<span class="end" title="Ends here">‖</span>';

  let card = '';
  if (isGuitar()) {
    const n = shape ? p.alts[gFocus].list.length : 0, at = shape ? p.pick[gFocus] : 0;
    card = `<div class="gcard">${shape ? `
      <b class="gname">${esc(chord.name)}</b>
      <button class="gstrum" id="gstrum" title="Strum it">${chordBox(shape, 2.3)}</button>
      <div class="galt"><button data-alt="-1" title="Shape lower on the neck"${at === 0 ? ' disabled' : ''}>◀</button><span>${at + 1} / ${n}</span><button data-alt="1" title="Shape higher on the neck"${at === n - 1 ? ' disabled' : ''}>▶</button></div>
      <code>${esc(shapeText(shape))}</code>` : '<p class="ghint">Pick a chord to see its shape and where its notes are on the neck</p>'}</div>`;
  }
  const legend = chord
    ? `<span><svg width="16" height="16"><circle cx="8" cy="8" r="7" class="k-tonic"/></svg>chord root</span>
       <span><svg width="16" height="16"><circle cx="8" cy="8" r="7" class="k-tone"/></svg>chord tone</span>
       <span><svg width="16" height="16"><circle cx="8" cy="8" r="5.5" class="k-pass"/></svg>other scale note</span>
       ${shape ? '<span><svg width="18" height="18"><circle cx="9" cy="9" r="7.5" class="k-ring"/></svg>the shape</span>' : ''}`
    : `<span><svg width="16" height="16"><circle cx="8" cy="8" r="7" class="k-tonic"/></svg>root</span>
       <span><svg width="16" height="16"><circle cx="8" cy="8" r="7" class="k-note"/></svg>scale note</span>
       ${v.notes.some((x) => x.blue) ? '<span><svg width="16" height="16"><circle cx="8" cy="8" r="7" class="k-blue"/></svg>blue note</span>' : ''}`;

  $('gview').innerHTML = `
    <div class="hprog">
      <select id="gbranch" class="select" aria-label="Progression" title="Progression">${branches}</select>
      <div class="hchords">
        <span class="scalechips">${scaleChips}</span><span class="sep"></span>${chips}${ending}
      </div>
    </div>
    <div class="hplay">
      ${metroButton()}<button class="play" id="galong" title="The progression on a loop, from the chord shown · Space">${gAlong ? '■ Stop' : '▶ Play'}</button>
      <button class="mic" id="gplay" title="Up and down the scale shown">${gPlaying ? '■ Stop' : '▶ Play scale'}</button>
      <button class="mic${micOn() ? ' on' : ''}" id="gmic" title="Tuner: play one open string at a time. Nothing is recorded or saved.">${micOn() ? '● Tuner on' : '🎤 Tune strings'}</button>
      <div class="hfield inline"><span>Position</span>${seg('gPos', [[0, 'Whole neck'], ...positions.map((x) =>
        [x.n, String(x.n), `Frets ${x.lo}–${x.hi}: ${positions.length === 5 ? 'two' : 'three'} notes per string${x.n === 1 ? ', starting on the root' : ''}`])])}</div>
      ${!isGuitar() ? '' : p.pos ? '<div class="hfield inline"><span>Shapes</span><em class="gnote">in position</em></div>'
        : `<div class="hfield inline"><span>Shapes</span>${seg('gVoice', [['easy', 'Easiest', 'Each chord’s easiest shape'], ['led', 'Close together', 'Shapes near each other on the neck, so the hand moves little']])}</div>`}
      <div class="hfield inline"><span>Bars per chord</span>${seg('bars', [[1, '1'], [2, '2']])}</div>
      <label class="tempo">Tempo <input id="gbpm" type="range" min="50" max="180" value="${state.bpm}"> <span id="gbpmv">${state.bpm}</span></label>
    </div>
    ${isGuitar() ? `<div class="hplay gstrumrow">
      <label class="gpat">Strum <select id="gpattern" class="select" aria-label="Strumming pattern">${strumOptions()}</select></label>
      ${strumStrip(currentStrum(), state.strum === 'custom')}
      ${state.strum === 'custom' ? customStrumControls() : `<span class="gpattip">${esc(currentStrum().tip)}</span>`}
      ${midiButton('gmidi', 'Drag into your DAW: this progression strummed with this pattern, one pass (guitar sound)')}
    </div>` : ''}
    <div class="gmain">${gTunerHtml(v.inst)}${card}<div class="neckbox">${neckSvg(v, shape, p.pos)}</div></div>
    <div class="gstaves">${guitarStaves(v, p, chord, shape)}</div>
    <div class="gkey">${legend}
      ${p.pos ? `<span><svg width="16" height="16"><circle cx="8" cy="8" r="7" class="k-out"/></svg>outside position ${p.pos.n}</span>` : ''}
      <span class="hint">Click a note to hear it · hover to see the same note elsewhere on the neck</span>
    </div>`;
  $('gbpm').oninput = (e) => { state.bpm = +e.target.value; $('gbpmv').textContent = state.bpm; save(); };
  wireStrumInputs('gpattern', 'gsteps');
  if ($('gmidi')) wireMidiDrag($('gmidi'), () => strumMidi(guitarProgression()));
  $('gbranch').onchange = (e) => {
    stopGuitar();
    state.selected = +e.target.value;
    gFocus = null;
    save();
    renderDetail();
    renderGuitar();
  };
}

/** Staff + tab for the guitar view: the focus (a position of the scale, or
 *  the chord: its shape and then note by note; on bass an arpeggio) and the
 *  progression (guitar shapes, or bass roots), one bar per chord. Written
 *  pitch: treble clef (bass clef on bass) with an 8 below; the ukulele is
 *  written at pitch, so no 8. */
function guitarStaves(v, p, chord, shape) {
  const bass = !isGuitar();
  const clef = v.inst.clef ?? (bass ? 'bass' : 'treble');
  // Fixed ledger room down to the lowest open string (B on 5-string bass, 7-string, baritone).
  const lowB = v.inst.strings[0] % 12 === 11;
  const span = v.inst.fretless ? [{ violin: -5, viola: -3, cello: -4 }[v.inst.id] ?? -2, 12]
    : bass ? [lowB ? -5 : -2, 12] : [lowB ? -10 : -7, 10];
  const keySig = keySignature(v.key, v.mode.id);
  const tabNote = (n, stack = false) => ({ ...n, stack, texts: [], cls: [n.tonic && 'tonic', n.blue && 'blue'].filter(Boolean).join(' ') });
  let focus;
  if (chord && shape) {
    const notes = shapeTab(shape, v.layer);
    focus = { title: `${chord.name} · the shape, then note by note`, sig: keySig,
      bars: [{ label: chord.name, notes: notes.map((n, i) => tabNote(n, i > 0)) }, { notes: notes.map((n) => tabNote(n)) }] };
  } else if (chord) {
    focus = { title: `${chord.name} · chord tones`, sig: keySig, bars: [{ label: chord.name, notes: bassArpeggio(v.layer, v.inst.strings, v.inst.written).map((n) => tabNote(n)) }] };
  } else {
    const pos = p.pos ?? fretPositions()[0];
    const solo = v.scale.id !== 'mode';
    focus = { title: `Scale · position ${pos.n}${p.pos ? '' : ' (choose a position to see another)'}`,
      sig: solo ? keySignature(v.tonic, v.minor ? 'aeolian' : 'ionian') : keySig,
      bars: [{ notes: positionTab(v, pos).map((n) => tabNote(n)) }] };
  }
  const layers = p.chords.map((c) => chordLayer(c, v.key, v.key));
  const lead = {
    title: bass ? 'Progression · roots' : 'Progression · shapes',
    sig: keySig,
    bars: p.chords.map((c, i) => ({ label: c.name, notes: bass
      ? [tabNote(bassArpeggio(layers[i], v.inst.strings, v.inst.written)[0])]
      : shapeTab(p.shapes[i], layers[i]).map((n, j) => tabNote(n, j > 0)) })),
  };
  return [focus, lead].map((s, i) => {
    const g = layoutStaff({ clef, sig: s.sig, bars: s.bars, span });
    return `<div class="staffbox"><h4>${esc(s.title)}</h4>${tabStaffSvg(g, v.inst.strings.length, i === 1 ? gFocus : null, i === 1, v.inst.written)}</div>`;
  }).join('');
}

/** A staff (from layoutStaff) with a tab staff under it; notes and fret
 *  numbers carry data-m (sounding MIDI), data-s and data-f (string, fret). */
function tabStaffSvg(g, n, current, clickBars = false, written = 12) {
  const gap = 10, tabTop = g.height + 10, tabH = (n - 1) * gap, H = tabTop + tabH + 10;
  const x0 = 4, x1 = g.width - 2;
  const [topLine, , , , botLine] = g.lines;
  const sy = (s) => tabTop + (n - 1 - s) * gap;
  const box = current !== null && g.barBoxes[current];
  const hl = box ? `<rect class="sbar-on" x="${box.x + 2}" y="${topLine - 22}" width="${box.w - 4}" height="${tabTop + tabH - topLine + 30}" rx="6"/>` : '';
  const lines = g.lines.map((y) => `<line class="sline" x1="${x0}" y1="${y}" x2="${x1}" y2="${y}"/>`).join('')
    + Array.from({ length: n }, (_, s) => `<line class="sline" x1="${x0}" y1="${sy(s)}" x2="${x1}" y2="${sy(s)}"/>`).join('');
  const clef = clefSvg(g) + (!written ? '' : g.clef.id === 'treble'
    ? `<text class="s8" x="17" y="${botLine + g.half * 5.4}">8</text>` : `<text class="s8" x="16" y="${botLine + g.half * 3.2}">8</text>`);
  const tab = ['T', 'A', 'B'].map((t, i) => `<text class="stab" x="16" y="${tabTop + tabH / 2 + (i - 1) * Math.min(12, tabH / 3)}">${t}</text>`).join('');
  const sig = g.sigGlyphs.map((s) => `<text class="sacc" x="${s.x}" y="${s.y}">${s.glyph}</text>`).join('');
  const bar = (x, y0, y1, last) => (last
    ? `<line class="sline" x1="${x - 4}" y1="${y0}" x2="${x - 4}" y2="${y1}"/><line class="sline thick" x1="${x}" y1="${y0}" x2="${x}" y2="${y1}"/>`
    : `<line class="sline" x1="${x}" y1="${y0}" x2="${x}" y2="${y1}"/>`);
  const bars = g.barlines.map((x, i) => {
    const last = i === g.barlines.length - 1;
    return bar(x, topLine, botLine, last) + bar(x, sy(n - 1), sy(0), last);
  }).join('');
  const labels = g.barBoxes.map((b, i) => (b.label ? `<text class="slabel${clickBars ? ' click' : ''}" ${clickBars ? `data-bar="${i}" ` : ''}x="${b.x + 16}" y="${Math.min(14, topLine - 14)}">${esc(b.label)}</text>` : '')).join('');
  const hits = clickBars ? barHits(g, 0, H) : '';
  const ids = (x) => `data-m="${x.midi}" data-s="${x.string}" data-f="${x.fret}"`;
  const notes = g.notes.map((x) => `<g class="snote ${x.cls}" ${ids(x)}>
      ${x.ledgers.map((y) => `<line class="sledger" x1="${x.x - 11}" y1="${y}" x2="${x.x + 11}" y2="${y}"/>`).join('')}
      ${x.acc ? `<text class="sacc" x="${x.accX}" y="${x.y}">${x.acc}</text>` : ''}
      <ellipse class="shead" cx="${x.x}" cy="${x.y}" rx="6.6" ry="4.6" transform="rotate(-20 ${x.x} ${x.y})"/>
      <rect class="shit" x="${x.x - 12}" y="${x.y - 9}" width="24" height="18"/></g>`).join('');
  const frets = g.notes.map((x) => {
    const w = x.fret > 9 ? 16 : 11;
    return `<g class="tabn" ${ids(x)}><rect class="tabbg" x="${x.col - w / 2}" y="${sy(x.string) - 6}" width="${w}" height="12"/><text x="${x.col}" y="${sy(x.string)}">${x.fret}</text></g>`;
  }).join('');
  return `<svg class="staff gstaff" width="${g.width}" height="${H}" viewBox="0 0 ${g.width} ${H}">${hl}${hits}${lines}${clef}${tab}${sig}${bars}${labels}${notes}${frets}</svg>`;
}

/** The strumming pattern in use: the style's own ("Auto") or the one picked. */
const currentStrum = () => (state.strum === 'auto' ? styleStrum(state.styleId)
  : state.strum === 'custom' ? customStrum(state.customStrum) : strumById(state.strum));

const STRUM_GLYPH = { D: '↓', U: '↑', x: '×', '-': '·' };

/** The pattern as arrows over the count; `data-k` = step, lit while playing.
 *  Editable (Custom): each step is a button that cycles on click. */
function strumStrip(pat, edit = false) {
  const n = pat.steps.length, cnt = counts(pat);
  const tip = edit ? 'Click a step: ↓ down, ↑ up, × chuck, · rest (right-click goes back)' : pat.tip;
  return `<span class="strumbar${n === 16 ? ' s16' : ''}${edit ? ' edit' : ''}" title="${esc(tip)}">${[...pat.steps].map((ch, i) =>
    `<span class="sb${i % (n / 4) === 0 ? ' beat' : ''}${ch === '-' ? ' rest' : ''}" data-k="${i}"${edit ? ` data-cs="${i}"` : ''}><b>${STRUM_GLYPH[ch] ?? ch}</b><small>${cnt[i]}</small></span>`).join('')}</span>`;
}

/** The pattern picker's options: Auto (the style's), the presets, Custom. */
const strumOptions = (mark = true) => {
  const sel = (id) => (mark && state.strum === id ? ' selected' : '');
  return `<option value="auto"${sel('auto')}>Auto: ${esc(styleStrum(state.styleId).name)}</option>
  ${STRUMS.map((x) => `<option value="${x.id}"${sel(x.id)}>${esc(x.name)}</option>`).join('')}
  <option value="custom"${sel('custom')}>Custom…</option>`;
};

/** Wires a pattern picker and (when Custom shows) the steps field by id. */
function wireStrumInputs(selectId, stepsId) {
  if ($(selectId)) $(selectId).onchange = (e) => {
    // The play panel's picker also has Off (its own on/off, pStrum).
    if (e.target.value === 'off') return update({ pStrum: false });
    // A first Custom starts from the pattern that was showing.
    const patch = { strum: e.target.value, ...(selectId === 'pstrumsel' ? { pStrum: true } : {}) };
    if (patch.strum === 'custom' && !state.customStrum) {
      const c = currentStrum();
      patch.customStrum = { steps: c.steps, swing: !!c.swing, short: !!c.short };
    }
    update(patch);
  };
  if ($(stepsId)) {
    $(stepsId).onchange = (e) => {
      const steps = cleanSteps(e.target.value);
      if (steps) editCustomStrum({ steps });
      else e.target.value = currentStrum().steps;
    };
    $(stepsId).onkeydown = (e) => { if (e.key === 'Enter') e.target.blur(); e.stopPropagation(); };
  }
}

/** Custom pattern controls: the steps as text, 8/16 steps, swing, palm mute. */
function customStrumControls(id = 'gsteps') {
  const c = currentStrum();
  const tog = (key, label, title, on, dis = false) =>
    `<button class="gtog${on ? ' on' : ''}" data-ctog="${key}" title="${title}"${dis ? ' disabled' : ''}>${label}</button>`;
  return `<span class="gcustom">
    <input id="${id}" class="gsteps" value="${c.steps}" maxlength="16" spellcheck="false" aria-label="Pattern steps"
      title="Type 8 or 16 steps: D down, U up, x chuck, - rest, 1–6 pick one string (1 = lowest)">
    ${tog('len', c.steps.length === 16 ? '16ths' : '8ths', 'Eighths or sixteenths', false)}
    ${tog('swing', 'Swing', 'Swung eighths: long-short (8 steps only)', c.swing, c.steps.length !== 8)}
    ${tog('short', 'Mute', 'Short, palm-muted hits', c.short)}
  </span>`;
}

/** Changes the custom pattern; restarts the play-along so it is heard. */
function editCustomStrum(patch) {
  const was = gAlong;
  update({ customStrum: { ...{ steps: currentStrum().steps, swing: false, short: false }, ...state.customStrum, ...patch } });
  if (was) playGuitarAlong();
}

/** A click (or right-click, `back`) on the custom pattern's steps/toggles. */
function customStrumClick(e, back = false) {
  if (state.strum !== 'custom') return false;
  const c = currentStrum();
  const st = e.target.closest('[data-cs]');
  if (st) {
    const i = +st.dataset.cs, s = [...c.steps];
    s[i] = cycleStep(s[i], back);
    editCustomStrum({ steps: s.join('') });
    return true;
  }
  const t = back ? null : e.target.closest('[data-ctog]');
  if (!t) return false;
  const k = t.dataset.ctog;
  if (k === 'len') editCustomStrum({ steps: resizeSteps(c.steps, c.steps.length === 8 ? 16 : 8) });
  else editCustomStrum({ [k]: !c[k] });
  return true;
}

/** The progression strummed with the pattern, one pass, as guitar MIDI. */
function strumMidi(p) {
  const pat = currentStrum(), beats = alongBeats(p.chords.length);
  const events = strumProgression(pat, p.shapes.map(voicingMidi), beats);
  const starts = beats.map((_, i) => beats.slice(0, i).reduce((a, b) => a + b, 0));
  const uke = state.fretInst.startsWith('ukulele');
  const name = midiFileName(`${model.s.key.name} ${MODES.find((m) => m.id === state.modeId).name}`, p.b.name, `${pat.name} ${frettedById(state.fretInst).name.toLowerCase()}`);
  return {
    name,
    bytes: notesToMidi(strumNotes(events), {
      // GM has no ukulele: nylon guitar.
      bpm: state.bpm, program: uke ? 24 : state.fretInst === 'banjo' ? 105 : GM_GUITAR, name: name.replace(/\.mid$/, ''),
      markers: p.chords.map((c, i) => ({ at: starts[i], text: c.name })),
    }),
  };
}

/** Sounds chord i: its guitar shape strummed, or on bass the piano chord. */
function soundGuitarChord(i) {
  const p = guitarProgression();
  if (p.shapes) playStrum(voicingMidi(p.shapes[i]));
  else playChord(p.chords[i]);
}

function wireGuitar() {
  $('gbar').onclick = (e) => {
    if (e.target.closest('#goptbtn')) { gOptsOpen = !gOptsOpen; renderGuitar(); return; }
    segClick(e);
  };
  document.addEventListener('mousedown', (e) => {
    if (gOptsOpen && !e.target.closest('.hoptwrap')) { gOptsOpen = false; renderGuitar(); }
  });
  $('gview').onclick = (e) => {
    if (e.target.closest('#gmic')) return micOn() ? gMicOff() : gMicStart();
    if (segClick(e)) return;
    if (customStrumClick(e)) return;
    if (e.target.closest('#galong')) return gAlong ? stopGuitar() : playGuitarAlong();
    if (e.target.closest('#gplay')) return gPlaying ? stopGuitar() : playFretScale();
    const sc = e.target.closest('[data-scale]');
    if (sc) {
      if (!gAlong) stopGuitar();
      gFocus = null;
      if (sc.dataset.scale !== state.hornScale) update({ hornScale: sc.dataset.scale });
      else renderGuitar();
      return;
    }
    const ch = e.target.closest('[data-gi], [data-bar]');
    if (ch) {
      const i = +(ch.dataset.gi ?? ch.dataset.bar);
      // Playing: jump there at once; else show and sound it (the playhead).
      if (gAlong) return playGuitarAlong(i, false);
      if (gPlaying) stopGuitar();
      gFocus = i;
      renderGuitar();
      soundGuitarChord(gFocus);
      return;
    }
    const alt = e.target.closest('[data-alt]');
    if (alt && gFocus !== null) {
      const p = guitarProgression();
      const n = p.alts[gFocus].list.length;
      gAlt[`${gFocus}:${p.chords[gFocus].name}`] = Math.max(0, Math.min(n - 1, p.pick[gFocus] + +alt.dataset.alt));
      renderGuitar();
      if (!gAlong) soundGuitarChord(gFocus);
      return;
    }
    if (e.target.closest('#gstrum') && gFocus !== null) return soundGuitarChord(gFocus);
    const n = e.target.closest('.fnote, .snote, .tabn');
    if (n) playNote(+n.dataset.m);
  };
  $('gview').oncontextmenu = (e) => { if (customStrumClick(e, true)) e.preventDefault(); };
  // Hovering a note rings every place the same pitch sits on the neck.
  // A staff or tab note marks its spot on the neck.
  $('gview').onmouseover = (e) => {
    $('gview').querySelectorAll('.same').forEach((x) => x.classList.remove('same'));
    const n = e.target.closest('.fnote');
    if (n) $('gview').querySelectorAll(`.fnote[data-m="${n.dataset.m}"]`).forEach((x) => x.classList.add('same'));
    const t = e.target.closest('.snote, .tabn');
    if (t) $('gview').querySelectorAll(`[data-s="${t.dataset.s}"][data-f="${t.dataset.f}"]`).forEach((x) => x.classList.add('same'));
  };
}

/** Play scale: in a position, its notes low to high and back, lighting the
 *  exact spots; on the whole neck, up and down from the lowest tonic,
 *  lighting every spot of each pitch. */
function playFretScale() {
  stopGuitar();
  const p = guitarProgression();
  const v = fretModel(gFocus === null ? null : p.chords[gFocus]);
  let run, sel;
  if (p.pos) {
    const seen = new Set();
    const up = v.strings.flatMap((s) => s.cells).filter((c) => c.note && inPosition(c, p.pos))
      .sort((a, b) => a.midi - b.midi || a.string - b.string)
      .filter((c) => !seen.has(c.midi) && seen.add(c.midi));
    const cells = [...up, ...up.slice(0, -1).reverse()];
    run = cells.map((c) => c.midi);
    sel = (i) => `[data-s="${cells[i].string}"][data-f="${cells[i].fret}"]`;
  } else {
    run = fretRun(v);
    sel = (i) => `[data-m="${run[i]}"]`;
  }
  gPlaying = true;
  $('gplay').textContent = '■ Stop';
  playLine(run, state.bpm, (i) => {
    $('gview').querySelectorAll('.playing').forEach((x) => x.classList.remove('playing'));
    $('gview').querySelectorAll(`.neckbox ${sel(i)}, .gstaves .staffbox:first-child ${sel(i)}`).forEach((x) => x.classList.add('playing'));
  }, stopGuitar);
}

/** Count-in, then the progression on a loop: strummed guitar shapes, or on
 *  bass the chords with the root line. The neck follows each chord. */
function playGuitarAlong(startAt = gFocus ?? 0, countIn = state.countIn) {
  stopGuitar();
  const p = guitarProgression(), beats = alongBeats(p.chords.length);
  gAlong = true;
  $('galong').textContent = '■ Stop';
  playAlong({
    chords: p.chords, beats, bpm: state.bpm,
    rhythm: p.shapes ? strumProgression(currentStrum(), p.shapes.map(voicingMidi), beats) : null,
    onHit: (e) => {
      $('gview').querySelectorAll('.strumbar .hit').forEach((x) => x.classList.remove('hit'));
      $('gview').querySelector(`.strumbar [data-k="${e.step}"]`)?.classList.add('hit');
    },
    line: p.shapes ? null : p.chords.map(bassRoot),
    countIn, startAt,
    onCount: (n) => { $('galong').textContent = `■ ${n + 1}…`; },
    onStep: (i) => {
      gFocus = i;
      renderGuitar();
      $('gview').querySelector(`[data-gi="${i}"]`)?.classList.add('playing');
    },
  });
}

function stopGuitar() {
  stop();
  gPlaying = false;
  gAlong = false;
  $('gview').querySelectorAll('.playing').forEach((x) => x.classList.remove('playing'));
  const b = $('gplay');
  if (b) b.textContent = '▶ Play scale';
  const a = $('galong');
  if (a) a.textContent = '▶ Play';
}

// ------------------------------------------------------------ string tuner

// The tuner's heard note and error.
let gHeard = null, gMicErr = null;

/** "low E", "A", … "high E" (guitar); plain names on bass. */
const stringWord = (inst, s) => (inst.id === 'guitar' && (s === 0 || s === inst.strings.length - 1)
  ? `${s === 0 ? 'low' : 'high'} E` : OPEN_NAMES[inst.strings[s] % 12]);

/** The string tuner: the nearest open string and how far off it is. */
function gTunerHtml(inst) {
  if (!micOn() && !gMicErr) return '';
  let html = '<h4>Tuner</h4>';
  if (gMicErr) html += `<p class="terr">${esc(gMicErr)}</p>`;
  else if (gHeard) {
    const t = nearestString(gHeard.midi, gHeard.cents, inst.strings), c = t.cents;
    const tone = Math.abs(c) <= IN_TUNE ? 'ok' : Math.abs(c) <= 30 ? 'near' : 'off';
    const pos = 50 + Math.max(-50, Math.min(50, c));
    html += `<div class="tnote">${esc(stringWord(inst, t.string))} <small>string</small></div>
      <div class="tneedle"><span class="tzone"></span><span class="tmark ${tone}" style="left:${pos}%"></span></div>
      <div class="tcents ${tone}">${Math.abs(c) <= 5 ? 'in tune' : `${c > 0 ? '+' : ''}${c}¢ · tune ${c > 0 ? 'down' : 'up'}`}</div>
      <div class="tsub">${Math.abs(c) > 100 ? 'far from this string: check which one you’re playing' : `${OPEN_NAMES[t.open % 12]}${Math.floor(t.open / 12) - 1} · ${inst.tuning}`}</div>`;
  } else {
    html += '<div class="tnote idle">Play one open string…</div><div class="tsub">Listening · nothing is recorded</div>';
  }
  return `<div class="staffbox tunerbox gtuner">${html}</div>`;
}

async function gMicStart() {
  const inst = FRETTED.find((i) => i.id === state.fretInst) ?? FRETTED[0];
  gMicErr = null;
  try {
    await startMic({
      minHz: freqOf(inst.strings[0] - 3), maxHz: freqOf(inst.strings.at(-1) + 15),
      size: inst.strings[0] < 33 ? 4096 : 2048, // bass low E (41 Hz) / B (31 Hz) needs the longer window
      onFrame: (s) => {
        gHeard = s;
        const box = document.querySelector('.gtuner');
        if (box) box.outerHTML = gTunerHtml(inst);
      },
    });
  } catch (e) {
    gMicErr = e?.name === 'NotAllowedError' ? 'Microphone access was blocked. Allow it for Chordfinder to use the tuner.'
      : e?.name === 'NotFoundError' ? 'No microphone found.'
        : `Microphone unavailable (${e?.message || e?.name || e}).`;
  }
  renderGuitar();
}

function gMicOff() {
  stopMic();
  gHeard = null;
  gMicErr = null;
  renderGuitar();
}

// ------------------------------------------------------------ microphone

let micError = null; // why the mic could not start, shown in the tuner box
let heard = null; // steady note from the mic: { midi (concert), cents, since }
let exercise = null; // "play it back": { targets: [cell], i, results: [{ cell, cents }] }
let lastResults = null; // the finished exercise, until the next one
let along = null; // play-along tally: { tone, scale, out, lastSince }
let tunerHtml = '';

const IN_TUNE = 15; // cents

const currentInst = () => instrumentById(hornInstId());
/** "alto sax", "alto G ocarina": only the first letter lowered, and not a
 *  key letter ("D whistle", "C trumpet"). */
const lowName = (inst) => (/^[A-G]{1,2}[♭♯]?(\s|$)/.test(inst.name) ? inst.name : inst.name[0].toLowerCase() + inst.name.slice(1));
const instWord = () => ({ brass: lowName(currentInst()), whistle: 'whistle', kalimba: 'kalimba', harmonica: 'harmonica', flute: lowName(currentInst()), clarinet: lowName(currentInst()), trombone: 'trombone' }[currentInst().family] ?? currentInst().family);
const shownShift = () => (state.pitch === 'written' ? currentInst().shift : 0);

async function micStart() {
  const inst = currentInst();
  micError = null;
  try {
    // Search a little beyond the instrument's sounding range.
    await startMic({
      minHz: freqOf(fam(inst).range.low - inst.shift - 2), maxHz: freqOf(fam(inst).range.high - inst.shift + 3), onFrame: onMicFrame,
      size: fam(inst).range.low - inst.shift < 33 ? 4096 : 2048, // tubas go below 47 Hz
    });
  } catch (e) {
    micError = e?.name === 'NotAllowedError' ? 'Microphone access was blocked. Allow it for Chordfinder to use the tuner.'
      : e?.name === 'NotFoundError' ? 'No microphone found.'
        : `Microphone unavailable (${e?.message || e?.name || e}).`;
    exercise = null;
  }
  renderHorn();
}

function micOff() {
  stopMic();
  heard = null;
  exercise = null;
  micError = null;
  renderHorn();
}

function onMicFrame(stable) {
  const changed = (stable?.midi ?? null) !== (heard?.midi ?? null) || stable?.since !== heard?.since;
  heard = stable;
  if (changed) {
    markHeard();
    if (stable && !exercise) showFinger(stable.midi + shownShift());
  }
  countAlong(); // once per note, including one already sounding when the loop starts
  if (exercise) stepExercise();
  renderTuner();
}

/** How the heard note relates to the focused chord: 'tone', 'scale' or
 *  'out' (null with the scale shown). Read from the grid's own marks. */
function relation(m) {
  if (hornFocus === null) return null;
  const cell = $('hgrid')?.querySelector(`.hcell[data-m="${m}"]`);
  return cell?.classList.contains('tone') ? 'tone' : cell?.classList.contains('in') ? 'scale' : 'out';
}

/** Rings the heard note on the grid and staves, coloured by `relation`. */
function markHeard() {
  const horn = $('horn');
  horn.querySelectorAll('.heard').forEach((el) => el.classList.remove('heard', 'heard-tone', 'heard-scale', 'heard-out'));
  if (!heard) return;
  const m = heard.midi + shownShift(), rel = relation(m);
  horn.querySelectorAll(`.hcell[data-m="${m}"], #hstaves .snote[data-m="${m}"]`)
    .forEach((el) => el.classList.add('heard', ...(rel ? [`heard-${rel}`] : [])));
}

function countAlong() {
  if (!alongPlaying || !along || !heard || heard.since === along.lastSince) return;
  const rel = relation(heard.midi + shownShift());
  if (!rel) return;
  along[rel]++;
  along.lastSince = heard.since;
}

/** One octave of the scale, up and down, as on the scale staff. */
function exerciseTargets() {
  const h = hornModel();
  const bass = bassStaff(h.inst);
  const { lo } = octaveWindow(h, bass ? 50 : 71);
  const up = h.cells.filter((c) => c.inScale && c.midi >= lo && c.midi <= lo + 12);
  return [...up, ...up.slice(0, -1).reverse()];
}

function startExercise() {
  stopHorn();
  hornFocus = null;
  // ownsMic: the exercise switched the mic on, so it switches it off again.
  exercise = { targets: exerciseTargets(), i: 0, results: [], ownsMic: !micOn() };
  lastResults = null;
  if (micOn()) renderHorn();
  else micStart();
}

/** Moves on once the target has sounded steadily for a moment. */
function stepExercise() {
  const tgt = exercise.targets[exercise.i];
  if (!heard || heard.midi !== tgt.sound || performance.now() - heard.since < 350) return;
  exercise.results.push({ cell: tgt, cents: heard.cents });
  exercise.i++;
  if (exercise.i >= exercise.targets.length) return endExercise(true);
  markTarget();
}

/** Ends the exercise (finished or stopped). If it turned the mic on, it
 *  turns it off again; a mic the user had on stays on. The results stay
 *  in the tuner box either way. */
function endExercise(done) {
  lastResults = done ? exercise.results : null;
  if (exercise.ownsMic) { stopMic(); heard = null; }
  exercise = null;
  renderHorn();
}

/** Highlights the note to play next and shows its fingering. */
function markTarget() {
  $('horn').querySelectorAll('.target').forEach((el) => el.classList.remove('target'));
  if (!exercise) return;
  const m = exercise.targets[exercise.i].midi;
  $('horn').querySelectorAll(`.hcell[data-m="${m}"], #hstaves .snote[data-m="${m}"]`).forEach((el) => el.classList.add('target'));
  showFinger(m);
}

/** The tuner box: heard note in the pitch shown, a cents needle, and the
 *  exercise or play-along feedback. Only rewritten when its text changes. */
function renderTuner(force = false) {
  const box = $('htuner');
  if (!box) return;
  const visible = micOn() || micError || lastResults;
  box.hidden = !visible;
  if (!visible) return;
  if (force) tunerHtml = '';
  const chord = hornFocus === null ? null : hornProgression().chords[hornFocus];
  const h = hornModel(chord);
  const nm = (n) => formatNote(n.letter, n.acc, state.names);
  const label = (m) => { const c = h.cells.find((x) => x.midi === m); return c ? `${nm(c)}${c.octave}` : ''; };
  let html = '<h4>Tuner</h4>';
  if (micError) html += `<p class="terr">${esc(micError)}</p>`;
  else if (micOn()) {
    if (heard) {
      const m = heard.midi + shownShift(), c = heard.cents, cell = h.cells.find((x) => x.midi === m);
      const tone = Math.abs(c) <= IN_TUNE ? 'ok' : Math.abs(c) <= 30 ? 'near' : 'off';
      const pos = 50 + Math.max(-50, Math.min(50, c));
      html += `<div class="tnote">${esc(label(m) || '—')}</div>
        <div class="tneedle"><span class="tzone"></span><span class="tmark ${tone}" style="left:${pos}%"></span></div>
        <div class="tcents ${tone}">${Math.abs(c) <= 5 ? 'in tune' : `${c > 0 ? '+' : ''}${c}¢ ${c > 0 ? 'sharp' : 'flat'}`}</div>
        <div class="tsub">${state.pitch === 'written' ? 'written' : 'concert'}${cell ? ` · ${state.pitch === 'written' ? 'sounds' : 'written'} ${esc(nm(cell.other))}${cell.other.octave}` : ` · outside the ${instWord()} range`}</div>`;
      if (alongPlaying && chord && cell) {
        const rel = relation(m), sym = chordSymbol(h.layer, state.names);
        html += `<div class="tfit ${rel}">${rel === 'tone' ? `${fnName[cell.fn]} of ${esc(sym)}` : rel === 'scale' ? `fits ${esc(sym)}` : `outside ${esc(sym)}`}</div>`;
      }
    } else {
      html += '<div class="tnote idle">Play a note…</div><div class="tsub">Listening · nothing is recorded</div>';
    }
  }
  if (along && (along.tone + along.scale + along.out)) {
    html += `<div class="ttally"><span class="tone">${along.tone} chord tones</span> · <span>${along.scale} in scale</span> · <span class="out">${along.out} outside</span></div>`;
  }
  if (exercise) {
    const t = exercise.targets[exercise.i];
    html += `<div class="texer">Play <b>${esc(label(t.midi))}</b> <small>${exercise.i + 1} / ${exercise.targets.length}</small></div>`;
  } else if (lastResults) {
    const sharp = lastResults.filter((r) => r.cents > IN_TUNE), flat = lastResults.filter((r) => r.cents < -IN_TUNE);
    const list = (rs) => rs.map((r) => `${esc(label(r.cell.midi))} (${r.cents > 0 ? '+' : ''}${r.cents}¢)`).join(', ');
    html += `<div class="tdone"><b>Scale done!</b> ${lastResults.length - sharp.length - flat.length} of ${lastResults.length} in tune
      ${sharp.length ? `<div class="out">Sharp: ${list(sharp)}</div>` : ''}${flat.length ? `<div class="out">Flat: ${list(flat)}</div>` : ''}</div>`;
  }
  if (html !== tunerHtml) { box.innerHTML = html; tunerHtml = html; }
  if (force) markTarget();
}

// ------------------------------------------------------------ main

/** Picking a style sets its tempo, chord colour, chord length and root chord,
 *  and moves to one of its modes if the current one isn't part of it. */
function styleDefaults(styleId) {
  const style = styleById(styleId);
  const { color, bpm, length, modifier = 'triad' } = style.defaults;
  const modes = styleModes(style);
  // Otherwise use the style's main mode: the first one its library lists.
  return { color, bpm, length, modifier, modeId: modes.includes(state.modeId) ? state.modeId : Object.keys(style.library)[0] };
}

function update(patch = {}) {
  if (playing) halt();
  if (linePlaying || alongPlaying) stopHorn();
  if (gPlaying || gAlong) stopGuitar();
  if (pianoBusy()) stopPiano();
  if ('styleId' in patch && patch.styleId !== state.styleId) patch = { ...styleDefaults(patch.styleId), ...patch };
  const keyChanged = ['rootPc', 'modeId', 'modifier', 'styleId'].some((k) => k in patch && patch[k] !== state[k]);
  // Each view's tuner has its own range and handler: switch it off when that changes.
  const micReset = ['view', 'fretInst'].some((k) => k in patch && patch[k] !== state[k]);
  Object.assign(state, patch);
  if (state.view !== 'chords') state.lastInst = viewInst(); // the instrument button returns here
  if (keyChanged) { state.selected = 0; shiftOpen = null; hornFocus = null; gFocus = null; }
  if ('gVoice' in patch || 'gPos' in patch) gAlt = {};
  resetPiano({ key: keyChanged, voicing: ['pVoicing', 'pMallet', 'pInst', 'pExt', 'pAltered', 'pReharm', 'selected'].some((k) => k in patch) });
  // A displayed MIDI number means something else in another pitch or key.
  if (['rootPc', 'modeId', 'instrument', 'ocInstrument', 'ocModel', 'recInstrument', 'recModel', 'brInstrument', 'whInstrument', 'flInstrument', 'clInstrument', 'tbInstrument', 'vcInstrument', 'kaInstrument', 'hmInstrument', 'pitch', 'view'].some((k) => k in patch)) fingerMidi = null;
  // The exercise's notes belong to one key, scale and pitch.
  if (exercise && ['rootPc', 'modeId', 'instrument', 'ocInstrument', 'ocModel', 'recInstrument', 'recModel', 'brInstrument', 'whInstrument', 'flInstrument', 'clInstrument', 'tbInstrument', 'vcInstrument', 'kaInstrument', 'hmInstrument', 'pitch', 'hornScale', 'view'].some((k) => k in patch && patch[k] !== state[k])) {
    if (exercise.ownsMic) { stopMic(); heard = null; }
    exercise = null;
  }
  if (micReset && micOn()) { stopMic(); heard = null; gHeard = null; }
  if (['instrument', 'ocInstrument', 'ocModel', 'recInstrument', 'brInstrument', 'whInstrument', 'flInstrument', 'clInstrument', 'tbInstrument', 'vcInstrument', 'kaInstrument', 'hmInstrument'].some((k) => patch[k] && patch[k] !== state[k]) && micOn()) queueMicrotask(micStart); // new pitch range
  save();
  const s = suggest(state);
  const tree = buildTree(s.templates);
  model = { s, tree, g: layout(tree, { compact: state.compact, returnStyle: state.returnStyle }) };
  if (!tree.branches.some((b) => b.id === state.selected)) state.selected = tree.branches[0].id;

  const mode = s.mode;
  const styleTag = s.style.id === 'theory' ? '' : ` · ${s.style.name}`;
  $('keyTitle').textContent = `${s.key.name} ${mode.name}${mode.alias ? ` (${mode.alias})` : ''}${styleTag} — root chord ${s.tonic.name}`;
  $('keyFeel').title = '';
  $('keyFeel').textContent = `${mode.feel}. ${tree.branches.length} progressions · scale ${s.key.scale.map((n) => n.name).join(' ')}`;
  markActive();
  $('lgLine').hidden = state.returnStyle !== 'line';
  $('lgNode').hidden = state.returnStyle !== 'node';
  renderScale(s);
  renderGraph();
  renderDetail();
  document.body.dataset.view = state.view;
  setLead({ ocarina: 'ocarina', recorder: 'recorder', whistle: 'recorder', flute: 'ocarina', clarinet: 'clarinet', brass: 'brass', trombone: 'brass', voice: 'ocarina', harmonica: 'clarinet' }[state.view] ?? 'synth');
  document.body.classList.toggle('hornview', isHornView()); // the wind views share one layout
  if (isHornView()) renderHorn();
  if (state.view === 'guitar') renderGuitar();
  if (state.view === 'piano') renderPianoView();
}

// Right-click plays a whole progression instead of opening the browser menu.
document.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  const b = branchForRightClick(e.target);
  if (b) playBranch(b);
});

/** The progression a right-click means: a label or R node's own branch; for
 *  a chord, the selected branch if it passes through it, else the chord's
 *  own branch; in the play panel, the selected progression. */
function branchForRightClick(target) {
  const { branches, nodes } = model.tree;
  const selected = selectedBranch();
  if (target.closest('#detail .chord')) return selected;
  const tagged = target.closest('#graph [data-b]');
  if (tagged) return branches.find((b) => b.id === +tagged.dataset.b) ?? null;
  const el = target.closest('#graph .node');
  if (!el) return null;
  const id = el.dataset.id;
  if (id === 'root' || selected.path.some((n) => n.id === id)) return selected;
  return nodes.find((n) => n.id === id)?.owner ?? null;
}

document.addEventListener('keydown', (e) => {
  if (state.view === 'piano') { if (pianoKey(e)) e.preventDefault(); return; }
  if (e.code === 'Space' && !e.target.closest('input, select')) {
    e.preventDefault();
    if (isHornView()) linePlaying || alongPlaying ? stopHorn() : playAlongNow();
    else if (state.view === 'guitar') gPlaying || gAlong ? stopGuitar() : playGuitarAlong();
    else playing ? halt() : playBranch(selectedBranch(), playhead);
  }
});

renderStatic();
wireGraph();
update();
