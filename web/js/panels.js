import { $ } from './dom.js';
import { emit } from './events.js';

/* Everything that opens over the study screen: the two other tabs, the sheets, the card viewer and the dialogs.
   `stack` holds what is open, oldest first. The browser history always has one entry per open item, so the back
   button (or gesture) of the phone closes the top-most one instead of leaving the app; Escape does the same. */
const stack = [], onClose = {}, timers = {};
const CLOSE_MS = 190;   // length of the closing animation of the sheets (style.css)

export const anyOpen = () => stack.length > 0;
export const isOpen = (id) => stack.includes(id);

export function open(id) {
  const el = $(id);
  clearTimeout(timers[id]);
  el.classList.remove('closing');
  el.hidden = false;
  if (!stack.includes(id)) stack.push(id);
  el.style.zIndex = el.classList.contains('tab') ? '' : 10 + stack.indexOf(id);   // what opened last is on top
  pushMissing();
  changed();
}
export function close(id) {
  const at = stack.indexOf(id), el = $(id);
  if (at < 0) return;
  stack.splice(at, 1);
  if (el.classList.contains('sheet')) {
    el.classList.add('closing');
    timers[id] = setTimeout(() => { el.hidden = true; el.classList.remove('closing'); }, CLOSE_MS);
  } else el.hidden = true;
  onClose[id]?.();
  changed();
}
const closeTop = () => close(stack[stack.length - 1]);

/* ── History ── */
let traveling = false, queued = false;
const depth = () => history.state?.depth || 0;
function changed() {
  emit('panels');
  if (!queued) { queued = true; setTimeout(sync, 0); }   // closing one thing and opening another counts as no change
}
function sync() {
  queued = false;
  if (traveling) return;
  const extra = depth() - stack.length;
  if (extra > 0) { traveling = true; history.go(-extra); }
  pushMissing();
}
function pushMissing() {
  while (!traveling && depth() < stack.length) history.pushState({ depth: depth() + 1 }, '');
}
window.addEventListener('popstate', () => {
  if (traveling) { traveling = false; return sync(); }
  while (stack.length > depth()) closeTop();
});
if (depth()) sync();   // the page was reloaded with something open
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && stack.length) closeTop(); });

/* ── Sheets ── */
// Registers `id`: its close button `id-close`, a tap on the dark backdrop, and dragging its head down
export function panel(id, { backdrop = true, closed } = {}) {
  const el = $(id);
  onClose[id] = closed;
  $(`${id}-close`)?.addEventListener('click', () => close(id));
  if (backdrop) el.addEventListener('click', (e) => { if (e.target === el) close(id); });
  if (el.classList.contains('sheet')) dragToClose(id, el.querySelector('.panel'));
}
function dragToClose(id, box) {
  const head = box.querySelector('.panel-head');
  let from = null;
  head.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    from = { y: e.clientY, t: e.timeStamp };
    head.setPointerCapture(e.pointerId);
    box.style.transition = 'none';
  });
  head.addEventListener('pointermove', (e) => { if (from) box.style.transform = `translateY(${Math.max(0, e.clientY - from.y)}px)`; });
  const end = (e) => {
    if (!from) return;
    const dy = e.clientY - from.y, speed = dy / Math.max(1, e.timeStamp - from.t);
    from = null;
    box.style.transition = '';
    if (e.type === 'pointerup' && (dy > 110 || (dy > 30 && speed > 0.6))) {
      box.style.setProperty('--from', `${dy}px`);   // the closing animation goes on from here
      close(id);
      setTimeout(() => box.style.removeProperty('--from'), CLOSE_MS);
    }
    box.style.transform = '';
  };
  head.addEventListener('pointerup', end);
  head.addEventListener('pointercancel', end);
}
