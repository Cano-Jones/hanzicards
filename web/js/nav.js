import { $ } from './dom.js';
import { on } from './events.js';
import { open, close, isOpen } from './panels.js';
import { drawLibrary } from './search-ui.js';
import { renderRank } from './rank.js';
import { openWriting } from './practice.js';

/* The bar at the bottom. Study is the base screen; Library, Write and Progress are panels over it, so the phone's back
   button returns to Study from either. While a card shows its answer, the ✗ / ✓ buttons take the place of the bar. */
const SCREENS = { library: ['search', drawLibrary], write: ['practice', openWriting], progress: ['rank', renderRank] };
const showing = (id) => isOpen(id) && $(id).classList.contains('tab');   // the writing screen of a card is not the tab
const BLOCK = 400;   // ms: a double tap on ✗ / ✓ must not press what appears in their place
let shownAt = 0;

function go(tab) {
  for (const [name, [id]] of Object.entries(SCREENS)) if (name !== tab) close(id);
  const screen = SCREENS[tab];
  if (screen && !isOpen(screen[0])) { if (tab !== 'write') open(screen[0]); screen[1](); }
}
$('nav').addEventListener('click', (e) => {
  const tab = e.target.closest('[data-tab]')?.dataset.tab;
  if (tab && performance.now() - shownAt > BLOCK) go(tab);
});
on('answering', (flipped) => { if (!flipped && document.body.classList.contains('answering')) shownAt = performance.now(); document.body.classList.toggle('answering', flipped); });
on('panels', () => {
  const current = Object.keys(SCREENS).find((name) => showing(SCREENS[name][0])) || 'study';
  document.body.classList.toggle('on-tab', current !== 'study');
  $('nav').querySelectorAll('[data-tab]').forEach((b) => {
    if (b.dataset.tab === current) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
});
