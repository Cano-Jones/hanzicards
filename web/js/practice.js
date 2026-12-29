import { $ } from './dom.js';
import { state, read, write } from './state.js';
import { t } from './i18n.js';
import { activeCards, view } from './cards.js';
import * as sch from './scheduler.js';
import { audioOn, play, stopSound } from './sound.js';
import { on } from './events.js';
import { panel, open, close, isOpen } from './panels.js';
import { isDark } from './theme.js';

/* Writing: the characters of a card, stroke by stroke. It is a tab of its own, which goes from word to word with no
   end, and a full screen for one card, opened by tapping its character. It is separate from the study session (nothing
   here changes the statistics or the schedule). The drawing is checked by hanzi-writer (js/vendor), against the stroke
   data in deck.json. Fingers, mouse and pen all work; with a pen, touches that are not the pen can be ignored (palm). */
const KEY = 'hanzicards-practice-v1';   // { guide: bool, palm: bool }
const SCRIPT = 'js/vendor/hanzi-writer.min.js';
const prefs = { guide: true, palm: true, ...read(KEY) };
const box = $('pr-canvas');
let openedAt = -1e9, card = null, index = 0, written = new Set(), recent = [], writer = null, mistakes = 0, runId = 0, penSeen = false;

let loading = null;
const loadLib = () => window.HanziWriter ? Promise.resolve() : (loading ||= new Promise((resolve, reject) => {
  const s = document.createElement('script');
  s.src = SCRIPT;
  s.onload = resolve;
  s.onerror = () => { loading = null; reject(new Error(`could not load ${SCRIPT}`)); };
  document.head.append(s);
}));

const setStatus = (text) => { $('pr-status').textContent = text; };
const asTab = () => $('practice').classList.contains('tab');
// The square paper takes the room that is left, up to 560 px
function fitSheet() {
  const area = $('pr-area'), px = Math.floor(Math.max(160, Math.min(560, area.clientWidth, area.clientHeight)));
  $('pr-sheet').style.width = $('pr-sheet').style.height = `${px}px`;
  return $('pr-canvas').clientWidth;
}

// The word: one small square per character, filled in as they are written (with the guide on, faint until then)
function renderWord() {
  const v = view(card), { glyphs } = state.deck;
  $('pr-pinyin').textContent = v.pinyin;
  $('pr-tr').textContent = v.translation;
  $('pr-chars').hidden = card.chars.length < 2;
  $('pr-chars').innerHTML = card.chars.map((ch, i) => `<button type="button" data-i="${i}" aria-label="${i + 1}"
    class="${i === index ? 'now' : ''}${written.has(i) ? ' done' : prefs.guide ? ' faint' : ''}"><svg viewBox="0 0 1024 1024" aria-hidden="true"><g transform="translate(0,900) scale(1,-1)">${
    glyphs[ch].map((d) => `<path d="${d}"/>`).join('')}</g></svg></button>`).join('');
  $('pr-guide').setAttribute('aria-pressed', String(prefs.guide));
  $('pr-next').classList.toggle('main', written.size === card.chars.length);
}

const loader = (ch, onLoad, onError) => {
  const { glyphs, medians } = state.deck;
  if (glyphs[ch] && medians?.[ch]) onLoad({ strokes: glyphs[ch], medians: medians[ch] });
  else onError(new Error(`no stroke data for ${ch}`));
};

async function start(i = index) {
  const my = ++runId;
  index = i;
  written.delete(i);
  renderWord();
  setStatus(t('practiceHint'));
  try { await loadLib(); } catch (e) { setStatus(String(e.message)); return; }
  if (my !== runId || !isOpen('practice')) return;
  writer?.cancelQuiz?.();
  box.innerHTML = '';
  const px = fitSheet();
  writer = window.HanziWriter.create(box, card.chars[index], {
    width: px, height: px, padding: Math.round(px * 0.05), charDataLoader: loader,
    showCharacter: false, showOutline: prefs.guide, outlineColor: isDark() ? '#51483b' : '#d8ccb4',
    strokeColor: isDark() ? '#efe6d5' : '#2b2b2b', drawingColor: isDark() ? '#df7a6c' : '#b3392f', highlightColor: '#2f7d4f', drawingWidth: Math.max(7, px / 42),
    strokeAnimationSpeed: 1.3, delayBetweenStrokes: 220, showHintAfterMisses: 3, highlightOnComplete: true, leniency: 1,
  });
  writer.quiz({
    onMistake: () => { mistakes++; },
    onComplete: () => {
      if (my !== runId) return;
      written.add(index);
      renderWord();
      if (index + 1 < card.chars.length && !written.has(index + 1)) { setStatus(t('practiceNextChar')); setTimeout(() => { if (my === runId) start(index + 1); }, 800); }
      else setStatus(t('practiceDone', mistakes));
    },
  });
}

// Shows a word and starts with its character number `at`
function load(c, at = 0) {
  card = c;
  written = new Set();
  mistakes = 0;
  $('practice').classList.toggle('none', !c);
  $('pr-sound').hidden = !audioOn();
  if (!c) { stop(); $('pr-pinyin').textContent = $('pr-chars').innerHTML = ''; $('pr-tr').textContent = t('noCards'); setStatus(''); return; }
  start(Math.min(Math.max(at, 0), c.chars.length - 1));
}
// The next word of the tab: chosen like the study cards, among the ones being studied, without repeating the last ones
function next() {
  const cards = activeCards();
  stopSound();
  if (!cards.length) return load(null);
  const c = sch.pick(cards, state.sched, Date.now(), recent.slice(-Math.min(5, cards.length - 1)));
  recent = [...recent, c.id].slice(-5);
  load(c);
}
function show(tab) {
  $('practice').classList.toggle('tab', tab);
  open('practice');
}
export const openWriting = () => { show(true); if (card && activeCards().includes(card)) load(card); else next(); };
function openFor(c, at = 0) {
  if (!c) return;
  openedAt = performance.now();
  show(false);
  load(c, at);
}
const stop = () => { runId++; writer?.cancelQuiz?.(); writer = null; box.innerHTML = ''; };

/* ── Pen and palm ── */
// Once a pen has been seen, touches that are not the pen (palm, resting fingers) are cancelled before hanzi-writer
// sees them. With no pen around, fingers work as always.
$('practice').addEventListener('pointerdown', (e) => { if (e.pointerType === 'pen') penSeen = true; }, true);
$('practice').addEventListener('pointermove', (e) => { if (e.pointerType === 'pen') penSeen = true; }, true);
const palmGuard = (e) => {
  const touches = [...e.changedTouches];
  if (touches.some((x) => x.touchType === 'stylus')) { penSeen = true; return; }
  if (!penSeen || !prefs.palm || !touches.length) return;
  e.preventDefault();
  e.stopImmediatePropagation();
};
['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach((n) => box.addEventListener(n, palmGuard, { capture: true, passive: false }));
export const _palmGuard = palmGuard;   // for tests

/* ── Controls ── */
// From a card it opens when the finger lifts, and the click that follows lands on this screen: for a moment every
// click on it is ignored (otherwise that click could press a button)
panel('practice', { closed: () => { stop(); stopSound(); }, backdrop: false });
$('practice').addEventListener('click', (e) => {
  if (performance.now() - openedAt < 450) { e.stopPropagation(); e.preventDefault(); }
}, true);
on('practice', openFor);   // tap on the character square of a card (study, library, viewer)
on('filter', () => { if (isOpen('practice') && asTab() && !activeCards().includes(card)) next(); });
on('theme', () => { if (isOpen('practice') && card) start(index); });
$('pr-chars').addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) start(Number(b.dataset.i)); });
$('pr-restart').addEventListener('click', () => load(card));
$('pr-next').addEventListener('click', next);
$('pr-sound').addEventListener('click', (e) => play(e.currentTarget, card));
$('pr-anim').addEventListener('click', async () => {
  if (!writer) return;
  const my = runId;
  writer.cancelQuiz();
  writer.hideOutline?.();
  writer.animateCharacter({ onComplete: () => { if (my === runId) start(index); } });
});
$('pr-guide').addEventListener('click', () => {
  prefs.guide = !prefs.guide; write(KEY, prefs);
  if (prefs.guide) writer?.showOutline?.(); else writer?.hideOutline?.();
  if (card) renderWord();
});
$('pr-palm').checked = prefs.palm;   // in Settings
$('pr-palm').addEventListener('change', (e) => { prefs.palm = e.target.checked; write(KEY, prefs); });
let resizeTimer;
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if (isOpen('practice') && card) start(index); }, 120); });
