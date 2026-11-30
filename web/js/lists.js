import { $, esc } from './dom.js';
import { state, save } from './state.js';
import { emit } from './events.js';
import { t } from './i18n.js';
import { isMarked } from './cards.js';
import { exportLists } from './files.js';
import { panel, open } from './panels.js';

/* Personal lists: the bottom sheet that adds / removes one card, and the bookmarks that open it */
let sheetCard = null;
export const newListId = () => 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();
const cleanName = (s) => String(s || '').trim().slice(0, 40);

// Repaints every bookmark on screen (study card, stacked cards, viewer, result rows) after a change
export function refreshMarks() {
  const colors = state.deck.theme.colors;
  document.querySelectorAll('.mk').forEach((el) => {
    const id = el.closest('[data-card]')?.dataset.card, on = id && isMarked(id), ico = el.querySelector('.ico');
    ico.setAttribute('fill', on ? colors.sound_on : 'none');
    ico.setAttribute('stroke', on ? colors.sound_on : colors.sound);
  });
  document.querySelectorAll('.rmark').forEach((el) => el.classList.toggle('on', isMarked(el.dataset.mark)));
}
function renderSheet() {
  const { lists } = state;
  $('lists-body').innerHTML = lists.length ? lists.map((l) =>
    `<div class="lrow"><input type="checkbox" id="lk-${l.id}" data-list="${l.id}"${l.ids.includes(sheetCard.id) ? ' checked' : ''}>
     <label for="lk-${l.id}">${esc(l.name)} <small>${l.ids.length}</small></label>
     <button type="button" data-exp="${l.id}" aria-label="⤓">⤓</button><button type="button" data-ren="${l.id}" aria-label="✎">✎</button><button type="button" data-del="${l.id}" aria-label="🗑">🗑</button></div>`).join('')
    : `<p class="note">${esc(t('listsEmpty'))}</p>`;
}
export function openLists(card) {
  if (!card) return;
  sheetCard = card;
  $('newlist').value = '';
  renderSheet();
  open('lists');
}
panel('lists', { closed: () => { sheetCard = null; refreshMarks(); } });

function addList() {
  const name = cleanName($('newlist').value);
  if (!name || state.lists.some((l) => sameName(l.name, name))) return;
  state.lists.push({ id: newListId(), name, ids: [sheetCard.id] });
  save('lists');
  $('newlist').value = '';
  renderSheet();
  refreshMarks();
}
$('newlist-add').addEventListener('click', addList);
$('newlist').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addList(); } });
$('lists-body').addEventListener('change', (e) => {
  const list = state.lists.find((l) => l.id === e.target.dataset.list);
  if (!list) return;
  list.ids = e.target.checked ? [...list.ids, sheetCard.id] : list.ids.filter((id) => id !== sheetCard.id);
  save('lists');
  renderSheet();
  refreshMarks();
});
$('lists-body').addEventListener('click', (e) => {
  const find = (attr) => { const el = e.target.closest(`[data-${attr}]`); return el && state.lists.find((l) => l.id === el.dataset[attr]); };
  const exp = find('exp'), ren = find('ren'), del = find('del');
  if (exp) exportLists([exp]);
  else if (ren) {
    const name = cleanName(prompt(t('renameAsk'), ren.name));
    if (name && !state.lists.some((l) => l !== ren && sameName(l.name, name))) { ren.name = name; save('lists'); renderSheet(); }
  } else if (del) {
    if (!confirm(t('deleteAsk', del.name))) return;
    state.lists = state.lists.filter((l) => l !== del);
    save('lists');
    emit('list-deleted', del.id);   // the search and the settings drop it from their selections
    renderSheet();
    refreshMarks();
  }
});

// The bookmark of a card (SVG, drawn in the card) or of a result row opens the sheet
document.addEventListener('click', (e) => {
  const mk = e.target.closest('.mk'), rm = e.target.closest('.rmark');
  if (mk) openLists(state.cardsById.get(mk.closest('[data-card]')?.dataset.card));
  else if (rm) openLists(state.cardsById.get(rm.dataset.mark));
});

// Long press on a result row, a stacked card or the viewer opens the sheet too
let press = null, suppress = false;
const cancelPress = () => { if (press) clearTimeout(press.timer); press = null; };
for (const host of [$('search-body'), $('viewer')]) {
  host.addEventListener('contextmenu', (e) => e.preventDefault());
  host.addEventListener('pointerdown', (e) => {
    suppress = false;
    const el = e.target.closest('.rc, .srow, #viewer-card');
    if (!el || e.target.closest('.snd, .mk, .rmark')) return;
    press = { x: e.clientX, y: e.clientY, timer: setTimeout(() => {
      suppress = true; press = null;
      openLists(state.cardsById.get(el.dataset.card || el.dataset.id));
    }, 550) };
  });
  host.addEventListener('pointermove', (e) => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) cancelPress(); });
  for (const ev of ['pointerup', 'pointercancel', 'scroll']) host.addEventListener(ev, cancelPress, true);
}
// The click that ends a long press must not open the card: true once, right after one
export const takeLongPress = () => { const was = suppress; suppress = false; return was; };
