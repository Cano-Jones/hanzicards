import { renderCard } from './card-svg.js';
import * as sch from './scheduler.js';
import { $ } from './dom.js';
import { state, save } from './state.js';
import { t } from './i18n.js';
import { activeCards, view, isMarked } from './cards.js';
import { audioOn, play, stopSound } from './sound.js';
import { anyOpen } from './panels.js';
import { on, emit } from './events.js';
import { cardTheme } from './theme.js';

/* The study screen: one card at a time; tap flips it, dragging a flipped card right / left answers */
const cardEl = $('card'), stage = $('stage');
let current = null, flipped = false, recentPicks = [];
let undoable = null, undoTimer = 0, leaveTimer = 0;   // the last answer, while it can be undone

// Every answer: counters for the card info, the card's memory state and the history log
function record(id, right) {
  undoable = { id, stats: state.stats[id] && { ...state.stats[id] }, sched: state.sched[id], picks: recentPicks };
  const now = Date.now(), st = state.stats[id] || (state.stats[id] = { ok: 0, ko: 0 });
  st[right ? 'ok' : 'ko']++;
  state.sched[id] = sch.update(state.sched[id], right, now);
  state.history.push([now, id, right ? 1 : 0]);
  save('stats', 'sched', 'history');
}
const UNDO_MS = 6000;
function offerUndo(yes) {
  clearTimeout(undoTimer);
  $('undo').hidden = !yes;
  if (yes) undoTimer = setTimeout(() => offerUndo(false), UNDO_MS); else undoable = null;
}
// Takes back the last answer (counters, memory state, history) and shows that card again, still turned over
function undo() {
  if (!undoable) return;
  clearTimeout(leaveTimer);
  const { id, stats, sched, picks } = undoable, put = (all, old) => { if (old) all[id] = old; else delete all[id]; };
  put(state.stats, stats);
  put(state.sched, sched);
  state.history.pop();
  save('stats', 'sched', 'history');
  offerUndo(false);
  recentPicks = picks.slice(0, -1);
  showCard(state.cardsById.get(id));
  setFlipped(true);
}
$('undo').addEventListener('click', undo);
on('progress-reset', () => offerUndo(false));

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
  const card = renderCard(view(current), deck.glyphs, cardTheme(), settings.lang, availW, availH,
    { back: audioOn(), front: audioOn() && settings.soundFront, mark: true, marked: isMarked(current.id), tip: t('tapFlip') });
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
  emit('answering', value);
  if (value && state.settings.autoplay && audioOn()) {
    const button = $('face-back').querySelector('.snd[data-say="word"]');
    if (button) play(button, current);
  }
}

export function showCard(card, animate = true) {
  cardEl.style.display = card ? '' : 'none';
  $('empty').hidden = Boolean(card);
  current = card;
  if (card) cardEl.dataset.card = card.id;
  if (!card) { setFlipped(false); return; }
  recentPicks = [...recentPicks, card.id].slice(-6);
  // Come back to the front instantly: with the flip animation running, the new card's answer would show for a moment
  cardEl.classList.add('reset');
  cardEl.classList.remove('leaving', 'snap', 'moving', 'flipped', 'entering', ...TURNS);
  cardEl.style.transform = '';
  dragX = 0;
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

// The card leaves at the speed it was released with (a button or a key press uses a default speed), so it never
// stops and starts again after the finger lets go. `speed` is in px/ms.
const LEAVE_SPEED = 1.5, LEAVE_MIN = 150, LEAVE_MAX = 280;
function answer(right, speed = LEAVE_SPEED) {
  if (!flipped || !current || cardEl.classList.contains('leaving')) return;
  record(current.id, right);
  const dir = right ? 1 : -1, target = dir * window.innerWidth;
  const ms = Math.round(Math.min(LEAVE_MAX, Math.max(LEAVE_MIN, Math.abs(target - dragX) / Math.max(speed, 0.8))));
  cardEl.classList.remove('dragging', 'snap', 'entering');
  void cardEl.offsetWidth;   // the transition starts from where the card really is, not from an earlier frame
  cardEl.style.setProperty('--leave', `${ms}ms`);
  cardEl.classList.add('moving', 'leaving');
  cardEl.style.transform = `translate3d(${target}px,0,0) rotate(${dir * 20}deg)`;
  offerUndo(true);
  leaveTimer = setTimeout(() => showCard(pickNext()), ms);
}

/* ── Gestures ── */
// The card follows the finger once per screen frame (pointer events can arrive faster or slower than that) and keeps
// its own layer while it moves. The last 100 ms of the finger are kept to know how fast it was going when released.
let drag = null, dragX = 0, frame = 0, trail = [];
const FLICK = 0.45, FLICK_MIN = 24;   // px/ms and px: a quick flick answers even if it was short
function paintDrag() {
  frame = 0;
  cardEl.style.transform = `translate3d(${dragX}px,0,0) rotate(${dragX / 25}deg)`;
  const progress = Math.min(1, Math.abs(dragX) / 90);
  $('badge-ok').style.opacity = flipped && dragX > 0 ? progress : 0;
  $('badge-ko').style.opacity = flipped && dragX < 0 ? progress : 0;
}
function speedOf() {   // px/ms over the last 100 ms (+ to the right)
  const last = trail[trail.length - 1], first = trail.find((p) => last.t - p.t <= 100);
  return first && last.t - first.t >= 8 ? (last.x - first.x) / (last.t - first.t) : 0;
}
cardEl.addEventListener('pointerdown', (e) => {
  if (cardEl.classList.contains('leaving')) return;
  const button = e.target.closest('.snd');
  if (button) { play(button, current); return; }   // a sound button neither flips nor drags the card
  if (e.target.closest('.mk')) return;              // nor does the list bookmark (opened on click)
  const square = e.target.closest('.pr');   // the character square of the back: a tap opens the writing practice
  drag = { x: e.clientX, moved: false, offset: 0, char: square ? Number(square.dataset.char) : -1 };
  trail = [{ t: e.timeStamp, x: e.clientX }];
  cardEl.setPointerCapture(e.pointerId);
  cardEl.classList.remove('snap', 'entering');
  cardEl.classList.add('dragging');
});
cardEl.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const raw = e.clientX - drag.x;
  trail.push({ t: e.timeStamp, x: e.clientX });
  if (trail.length > 12) trail.shift();
  if (!drag.moved) {
    if (Math.abs(raw) <= 8) return;
    drag.moved = true;
    drag.offset = raw;   // the card starts moving from where it is, not 8 px ahead
    cardEl.classList.add('moving');
  }
  dragX = raw - drag.offset;
  if (!frame) frame = requestAnimationFrame(paintDrag);
});
function endDrag(e) {
  if (!drag) return;
  const { moved, char } = drag, speed = trail.length > 1 ? speedOf() : 0;
  drag = null;
  cancelAnimationFrame(frame);
  cardEl.classList.remove('dragging');
  if (!moved) {
    if (char < 0) return setFlipped(!flipped, true);
    return e?.type === 'pointerup' && current ? emit('practice', current, char) : undefined;
  }
  paintDrag();
  $('badge-ok').style.opacity = $('badge-ko').style.opacity = 0;
  const far = Math.abs(dragX) > Math.max(70, cardEl.clientWidth * 0.22);
  const flick = Math.abs(dragX) > FLICK_MIN && Math.abs(speed) > FLICK && Math.sign(speed) === Math.sign(dragX);
  if (flipped && (far || flick)) return answer(dragX > 0, Math.abs(speed));
  cardEl.classList.add('snap');
  cardEl.style.transform = '';
  dragX = 0;
  setTimeout(() => { if (!drag && !cardEl.classList.contains('leaving')) cardEl.classList.remove('moving'); }, 260);
}
cardEl.addEventListener('pointerup', endDrag);
cardEl.addEventListener('pointercancel', endDrag);
$('ok').addEventListener('click', () => answer(true));
$('ko').addEventListener('click', () => answer(false));

window.addEventListener('keydown', (e) => {
  if (anyOpen() || e.target.closest('header, #nav')) return;
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setFlipped(!flipped, true); }
  else if (e.key === 'ArrowRight') answer(true);
  else if (e.key === 'ArrowLeft') answer(false);
  else if (e.key === 'z') undo();
});
let resizeTimer;
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(layoutIfResized, 80); });
window.addEventListener('orientationchange', () => setTimeout(layoutIfResized, 200));
