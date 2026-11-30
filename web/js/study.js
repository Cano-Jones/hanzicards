import { renderCard } from './card-svg.js';
import * as sch from './scheduler.js';
import { $ } from './dom.js';
import { state, save } from './state.js';
import { t } from './i18n.js';
import { activeCards, view, isMarked } from './cards.js';
import { audioOn, play, stopSound } from './sound.js';
import { anyOpen } from './panels.js';

/* The study screen: one card at a time; tap flips it, dragging a flipped card right / left answers */
const cardEl = $('card'), stage = $('stage');
let current = null, flipped = false, recentPicks = [];

// Every answer: counters for the card info, the card's memory state and the history log
function record(id, right) {
  const now = Date.now(), st = state.stats[id] || (state.stats[id] = { ok: 0, ko: 0 });
  st[right ? 'ok' : 'ko']++;
  state.sched[id] = sch.update(state.sched[id], right, now);
  state.history.push([now, id, right ? 1 : 0]);
  save('stats', 'sched', 'history');
}
export function pickNext() {
  const cards = activeCards();
  if (!cards.length) return null;
  return sch.pick(cards, state.sched, Date.now(), recentPicks.slice(-Math.min(2, cards.length - 1)));
}

let lastSize = '';
// Window resizes that do not change the card's room (Android's address bar, for one) must not rebuild the faces:
// swapping the SVGs while the card is flipping is what made one half turn before the other
export function layoutIfResized() {
  if (!current) return;
  const w = stage.clientWidth, h = stage.clientHeight;
  if (`${w}x${h}` !== lastSize) layout();
}

export function layout() {
  stopSound();
  if (!current) return;
  const cs = getComputedStyle(stage);
  const availW = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const availH = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  if (availW < 50 || availH < 50) return;
  const { deck, settings } = state;
  const card = renderCard(view(current), deck.glyphs, deck.theme, settings.lang, availW, availH,
    { back: audioOn(), front: audioOn() && settings.soundFront, mark: true, marked: isMarked(current.id) });
  lastSize = `${stage.clientWidth}x${stage.clientHeight}`;
  const scale = Math.min(availW / card.W, availH / card.H);
  cardEl.style.width = `${Math.floor(card.W * scale)}px`;
  cardEl.style.height = `${Math.floor(card.H * scale)}px`;
  cardEl.style.setProperty('--r', `${30 * scale}px`);   // the SVG card's corner radius (30 units), for the shadow
  $('face-front').innerHTML = card.front;
  $('face-back').innerHTML = card.back;
}

const TURNS = ['turn-fwd', 'turn-back'];
function setFlipped(value, animate = false) {
  const changed = value !== flipped;
  flipped = value;
  cardEl.classList.remove(...TURNS);
  if (animate && changed) { void cardEl.offsetWidth; cardEl.classList.add(value ? 'turn-fwd' : 'turn-back'); }
  cardEl.classList.toggle('flipped', value);
  $('ok').disabled = $('ko').disabled = !value;
  $('hint').textContent = '';
  if (value && state.settings.autoplay && audioOn()) {
    const button = $('face-back').querySelector('.snd[data-say="word"]');
    if (button) play(button, current);
  }
}

export function showCard(card, animate = true) {
  cardEl.style.display = card ? '' : 'none';
  current = card;
  if (card) cardEl.dataset.card = card.id;
  if (!card) { setFlipped(false); $('hint').textContent = t('noCards'); return; }
  recentPicks = [...recentPicks, card.id].slice(-6);
  // Come back to the front instantly: with the flip animation running, the new card's answer would show for a moment
  cardEl.classList.add('reset');
  cardEl.classList.remove('leaving', 'snap', 'flipped', 'entering', ...TURNS);
  cardEl.style.transform = '';
  setFlipped(false);
  layout();
  void cardEl.offsetWidth;
  cardEl.classList.remove('reset');
  if (animate) { void cardEl.offsetWidth; cardEl.classList.add('entering'); }
}
// After a change in the settings or the lists: keep the card if it is still active, else pick another
export function refreshStudy() {
  if (current && activeCards().some((c) => c.id === current.id)) layout();
  else showCard(pickNext());
}

function answer(right) {
  if (!flipped || !current) return;
  record(current.id, right);
  const dir = right ? 1 : -1;
  cardEl.classList.remove('dragging', 'snap', 'entering');
  cardEl.classList.add('leaving');
  cardEl.style.transform = `translateX(${dir * window.innerWidth}px) rotate(${dir * 20}deg)`;
  setTimeout(() => showCard(pickNext()), 280);
}

/* ── Gestures ── */
let drag = null, dragX = 0;
cardEl.addEventListener('pointerdown', (e) => {
  if (cardEl.classList.contains('leaving')) return;
  const button = e.target.closest('.snd');
  if (button) { play(button, current); return; }   // a sound button neither flips nor drags the card
  if (e.target.closest('.mk')) return;              // nor does the list bookmark (opened on click)
  drag = { x: e.clientX, moved: false };
  cardEl.setPointerCapture(e.pointerId);
  cardEl.classList.remove('snap', 'entering');
  cardEl.classList.add('dragging');
});
cardEl.addEventListener('pointermove', (e) => {
  if (!drag) return;
  dragX = e.clientX - drag.x;
  if (Math.abs(dragX) > 8) drag.moved = true;
  if (!drag.moved) return;
  cardEl.style.transform = `translateX(${dragX}px) rotate(${dragX / 25}deg)`;
  const progress = Math.min(1, Math.abs(dragX) / 90);
  $('badge-ok').style.opacity = flipped && dragX > 0 ? progress : 0;
  $('badge-ko').style.opacity = flipped && dragX < 0 ? progress : 0;
});
function endDrag() {
  if (!drag) return;
  const { moved } = drag;
  drag = null;
  cardEl.classList.remove('dragging');
  $('badge-ok').style.opacity = $('badge-ko').style.opacity = 0;
  if (!moved) return setFlipped(!flipped, true);
  if (flipped && Math.abs(dragX) > Math.max(70, cardEl.clientWidth * 0.22)) return answer(dragX > 0);
  cardEl.classList.add('snap');
  cardEl.style.transform = '';
}
cardEl.addEventListener('pointerup', endDrag);
cardEl.addEventListener('pointercancel', endDrag);
$('ok').addEventListener('click', () => answer(true));
$('ko').addEventListener('click', () => answer(false));

window.addEventListener('keydown', (e) => {
  if (anyOpen()) return;
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setFlipped(!flipped, true); }
  else if (e.key === 'ArrowRight') answer(true);
  else if (e.key === 'ArrowLeft') answer(false);
});
let resizeTimer;
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(layoutIfResized, 80); });
window.addEventListener('orientationchange', () => setTimeout(layoutIfResized, 200));
