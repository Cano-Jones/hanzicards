import { $ } from './dom.js';
import { state, read, write } from './state.js';
import { t } from './i18n.js';
import { activeCards, view } from './cards.js';
import { on } from './events.js';
import { panel, open, close } from './panels.js';

/* Writing practice: write the characters of a card stroke by stroke. It is separate from the study session (nothing
   here changes the statistics or the schedule). The drawing is checked by hanzi-writer (js/vendor), against the stroke
   data in deck.json. Fingers, mouse and pen all work; with a pen, touches that are not the pen can be ignored (palm). */
const KEY = 'hanzicards-practice-v1';   // { guide: bool, palm: bool }
const SCRIPT = 'js/vendor/hanzi-writer.min.js';
const prefs = { guide: true, palm: true, ...read(KEY) };
const box = $('pr-canvas');
let openedAt = 0, card = null, index = 0, writer = null, mistakes = 0, runId = 0, penSeen = false;

let loading = null;
const loadLib = () => window.HanziWriter ? Promise.resolve() : (loading ||= new Promise((resolve, reject) => {
  const s = document.createElement('script');
  s.src = SCRIPT;
  s.onload = resolve;
  s.onerror = () => { loading = null; reject(new Error(`could not load ${SCRIPT}`)); };
  document.head.append(s);
}));

const size = () => Math.max(200, Math.min(360, window.innerWidth - 56, Math.floor(window.innerHeight * 0.42)));
const setStatus = (text) => { $('pr-status').textContent = text; };

function renderTabs() {
  $('pr-chars').innerHTML = card.chars.map((ch, i) =>
    `<button type="button" class="chip${i === index ? ' on' : ''}" data-i="${i}">${ch}</button>`).join('');
  $('pr-chars').hidden = card.chars.length < 2;
}
function renderHeader() {
  const v = view(card);
  $('pr-pinyin').textContent = v.pinyin;
  $('pr-tr').textContent = v.translation;
}

const loader = (ch, onLoad, onError) => {
  const { glyphs, medians } = state.deck;
  if (glyphs[ch] && medians?.[ch]) onLoad({ strokes: glyphs[ch], medians: medians[ch] });
  else onError(new Error(`no stroke data for ${ch}`));
};

async function start(i = index) {
  const my = ++runId;
  index = i;
  mistakes = 0;
  renderTabs();
  setStatus(t('practiceHint'));
  try { await loadLib(); } catch (e) { setStatus(String(e.message)); return; }
  if (my !== runId || $('practice').hidden) return;
  writer?.cancelQuiz?.();
  box.innerHTML = '';
  const px = size();
  box.style.width = box.style.height = `${px}px`;
  writer = window.HanziWriter.create(box, card.chars[index], {
    width: px, height: px, padding: 14, charDataLoader: loader,
    showCharacter: false, showOutline: prefs.guide, outlineColor: '#d8ccb4',
    strokeColor: '#2b2b2b', drawingColor: '#b3392f', highlightColor: '#2f7d4f', drawingWidth: 7,
    strokeAnimationSpeed: 1.3, delayBetweenStrokes: 220, showHintAfterMisses: 3, highlightOnComplete: true, leniency: 1,
  });
  writer.quiz({
    onMistake: () => { mistakes++; },
    onComplete: () => {
      if (my !== runId) return;
      if (index + 1 < card.chars.length) { setStatus(t('practiceNextChar')); setTimeout(() => { if (my === runId) start(index + 1); }, 800); }
      else setStatus(t('practiceDone', mistakes));
    },
  });
}

function openFor(c, at = 0) {
  if (!c) return;
  card = c;
  renderHeader();
  $('pr-guide').checked = prefs.guide;
  $('pr-palm').checked = prefs.palm;
  openedAt = performance.now();
  open('practice');
  start(Math.min(Math.max(at, 0), c.chars.length - 1));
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
// The practice opens when the finger lifts, and the click that follows lands on the practice itself: for a moment
// every click on it is ignored (otherwise that click would hit its backdrop and close it, or press a button)
panel('practice', { closed: stop, backdrop: false });
$('practice').addEventListener('click', (e) => {
  if (performance.now() - openedAt < 450) { e.stopPropagation(); e.preventDefault(); }
}, true);
$('practice').addEventListener('click', (e) => { if (e.target === $('practice')) close('practice'); });
on('practice', openFor);   // tap on the character square of a card (study, search, viewer)
$('pr-chars').addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) start(Number(b.dataset.i)); });
$('pr-restart').addEventListener('click', () => start(index));
$('pr-anim').addEventListener('click', async () => {
  if (!writer) return;
  const my = runId;
  writer.cancelQuiz();
  writer.hideOutline?.();
  writer.animateCharacter({ onComplete: () => { if (my === runId) start(index); } });
});
$('pr-guide').addEventListener('change', (e) => {
  prefs.guide = e.target.checked; write(KEY, prefs);
  if (prefs.guide) writer?.showOutline?.(); else writer?.hideOutline?.();
});
$('pr-palm').addEventListener('change', (e) => { prefs.palm = e.target.checked; write(KEY, prefs); });
window.addEventListener('resize', () => { if (!$('practice').hidden && card) start(index); });
