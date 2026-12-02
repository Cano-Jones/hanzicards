import { $ } from './dom.js';

/* Every overlay (bottom sheet or full screen). Each panel `X` has a close button `X-close`;
   clicking its dark backdrop closes it too (except the search screen). Escape closes the top-most one. */
const ORDER = ['practice', 'pick', 'lists', 'viewer', 'search', 'rank', 'settings'];   // top-most first
const onClose = {};

export const open = (id) => { $(id).hidden = false; };
export const close = (id) => { $(id).hidden = true; onClose[id]?.(); };
export const anyOpen = () => ORDER.some((id) => !$(id).hidden);

export function panel(id, { backdrop = true, closed } = {}) {
  onClose[id] = closed;
  $(`${id}-close`).addEventListener('click', () => close(id));
  if (backdrop) $(id).addEventListener('click', (e) => { if (e.target === $(id)) close(id); });
}

window.addEventListener('keydown', (e) => {
  const top = ORDER.find((id) => !$(id).hidden);
  if (top && e.key === 'Escape') close(top);
});
