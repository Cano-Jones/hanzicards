import { $, esc } from './dom.js';
import { state, save } from './state.js';
import { emit } from './events.js';
import { t } from './i18n.js';
import { isMarked } from './cards.js';
import { exportLists } from './files.js';
import { panel, open, close } from './panels.js';
import { cardTheme } from './theme.js';
import { ask, askText } from './dialog.js';

/* Personal lists: the sheet that adds / removes one card (or, opened from the library, just manages the lists), and
   the bookmarks that open it */
let sheetCard = null;   // null: managing
export const newListId = () => 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();
const cleanName = (s) => String(s || '').trim().slice(0, 40);

// Repaints every bookmark on screen (study card, stacked cards, viewer, result rows) after a change
export function refreshMarks() {
  const colors = cardTheme().colors;
  document.querySelectorAll('.mk').forEach((el) => {
    const id = el.closest('[data-card]')?.dataset.card, on = id && isMarked(id), ico = el.querySelector('.ico');
    ico.setAttribute('fill', on ? colors.sound_on : 'none');
    ico.setAttribute('stroke', on ? colors.sound_on : colors.sound);
  });
  document.querySelectorAll('.rmark').forEach((el) => el.classList.toggle('on', isMarked(el.dataset.mark)));
}
const icon = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const DOWN = icon('<path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2"/><path d="M7 11l5 5l5 -5"/><path d="M12 4v12"/>');
const PENCIL = icon('<path d="M4 20h4l10.500 -10.500a2.828 2.828 0 1 0 -4 -4l-10.500 10.500v4"/><path d="M13.500 6.500l4 4"/>');
const TRASH = icon('<path d="M4 7h16"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12"/><path d="M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3"/>');
function renderSheet() {
  const { lists } = state;
  $('lists-body').innerHTML = lists.length ? lists.map((l) =>
    `<div class="lrow">${sheetCard ? `<input type="checkbox" id="lk-${l.id}" data-list="${l.id}"${l.ids.includes(sheetCard.id) ? ' checked' : ''}>
     <label for="lk-${l.id}">${esc(l.name)} <small>${l.ids.length}</small></label>` : `<button type="button" class="lname" data-see="${l.id}">★ ${esc(l.name)} <small>${l.ids.length}</small></button>`}
     <button type="button" data-exp="${l.id}" aria-label="${esc(t('exportBtn'))}">${DOWN}</button><button type="button" data-ren="${l.id}" aria-label="${esc(t('rename'))}">${PENCIL}</button><button type="button" data-del="${l.id}" aria-label="${esc(t('remove'))}">${TRASH}</button></div>`).join('')
    : `<p class="note">${esc(t('listsEmpty'))}</p>`;
}
export function openLists(card) {
  sheetCard = card;
  $('newlist').value = '';
  $('lists-title').textContent = card ? `${t('lists')} · ${card.chars.join('')}` : t('lists');
  renderSheet();
  open('lists');
}
panel('lists', { closed: refreshMarks });
// After any change: saved, and shown everywhere
function commit() {
  save('lists');
  renderSheet();
  refreshMarks();
  emit('lists-changed');
}

function addList() {
  const name = cleanName($('newlist').value);
  if (!name || state.lists.some((l) => sameName(l.name, name))) return;
  state.lists.push({ id: newListId(), name, ids: sheetCard ? [sheetCard.id] : [] });
  $('newlist').value = '';
  commit();
}
$('newlist-add').addEventListener('click', addList);
$('newlist').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addList(); } });
$('lists-body').addEventListener('change', (e) => {
  const list = state.lists.find((l) => l.id === e.target.dataset.list);
  if (!list) return;
  list.ids = e.target.checked ? [...list.ids, sheetCard.id] : list.ids.filter((id) => id !== sheetCard.id);
  commit();
});
$('lists-body').addEventListener('click', async (e) => {
  const find = (attr) => { const el = e.target.closest(`[data-${attr}]`); return el && state.lists.find((l) => l.id === el.dataset[attr]); };
  const exp = find('exp'), ren = find('ren'), del = find('del'), see = find('see');
  if (see) { close('lists'); emit('show-list', see.id); }
  else if (exp) exportLists([exp]);
  else if (ren) {
    const name = cleanName(await askText(t('renameAsk'), ren.name, t('rename')));
    if (name && !state.lists.some((l) => l !== ren && sameName(l.name, name))) { ren.name = name; commit(); }
  } else if (del) {
    if (!await ask(t('deleteAsk', del.name), t('remove'), true)) return;
    state.lists = state.lists.filter((l) => l !== del);
    emit('list-deleted', del.id);   // the library and the filter drop it from their selections
    commit();
  }
});

// The bookmark of a card (SVG, drawn in the card) or of a result row opens the sheet
document.addEventListener('click', (e) => {
  const mk = e.target.closest('.mk'), rm = e.target.closest('.rmark');
  const card = state.cardsById.get(mk ? mk.closest('[data-card]')?.dataset.card : rm?.dataset.mark);
  if (card) openLists(card);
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
