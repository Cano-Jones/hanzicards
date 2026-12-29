import { renderCard } from './card-svg.js';
import { search, fold } from './search.js';
import { $, esc, toggle } from './dom.js';
import { state, save } from './state.js';
import { on, emit } from './events.js';
import { t } from './i18n.js';
import { view, cardLang, isMarked } from './cards.js';
import { audioOn, stopSound, bindSoundButtons } from './sound.js';
import { takeLongPress, openLists } from './lists.js';
import { labelName, labelGroups } from './labels.js';
import { cardTheme } from './theme.js';
import { panel, open, isOpen } from './panels.js';

/* Library: every card, narrowed by the chips (lists and labels) and the search box (hanzi, pinyin, translations). The
   shortcuts #label and #all show the cards drawn in full instead of rows. Also the full-screen card viewer */
const BOOKMARK_HTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 7v14l-6 -4l-6 4v-14a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4z"/></svg>';
let tagSel = [], tagLists = [], allOrder = null, lazy = null, viewing = null;

function cardBack(c, availW, availH) {
  const lang = cardLang(c);
  return { ...renderCard(view(c, lang), state.deck.glyphs, cardTheme(), lang, availW, availH, { back: audioOn(), mark: true, marked: isMarked(c.id) }), lang };
}
function resultRow({ card, hit }) {
  const lang = cardLang(card), tr = view(card, lang).translation;
  const why = hit && hit.kind === 'tr' && hit.lang !== lang ? `${hit.lang}: ${hit.text}` : '';
  return `<div class="srow" role="button" tabindex="0" data-id="${esc(card.id)}"><span class="hz">${esc(card.chars.join(''))}</span>
    <span><div class="py">${esc(card.pinyin)}</div><div class="tr">${esc(tr)}</div></span><span class="why">${esc(why)}</span>
    <button type="button" class="rmark${isMarked(card.id) ? ' on' : ''}" data-mark="${esc(card.id)}" aria-label="${esc(t('lists'))}">${BOOKMARK_HTML}</button></div>`;
}

/* ── Stacked cards: always in their landscape layout, whatever the screen ── */
// Only empty frames of the right size are written; fillCards() draws each card when it gets close to the visible area
function stack(cards) {
  const w = Math.min($('search-body').clientWidth - 24, 460), probe = cardBack(cards[0], w, w / 1.5), h = Math.round(w * probe.H / probe.W);
  return cards.map((c) => `<div class="rc" data-card="${esc(c.id)}" style="width:${w}px;height:${h}px"></div>`).join('');
}
function fillCards() {
  if (lazy) lazy.disconnect();
  lazy = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      lazy.unobserve(target);
      const w = parseInt(target.style.width, 10), r = cardBack(state.cardsById.get(target.dataset.card), w, w / 1.5);
      target.dataset.lang = r.lang;
      target.innerHTML = r.back;
    }
  }, { root: $('search-body'), rootMargin: '700px 0px' });
  $('search-body').querySelectorAll('.rc').forEach((el) => lazy.observe(el));
}
const head = (text, extra = '') => `<div class="shead"><span>${esc(text)}</span>${extra}</div>`;

/* ── What the body shows: #all, #labels, results or the recent searches ── */
// "#all": every card in random order (reshuffled each time it is typed, not on every redraw)
function renderAll() {
  if (!allOrder) {
    allOrder = [...state.deck.cards];
    for (let i = allOrder.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [allOrder[i], allOrder[j]] = [allOrder[j], allOrder[i]]; }
  }
  $('search-body').innerHTML = head(`${t('cardsCount', allOrder.length)} · ${t('random')}`) + stack(allOrder);
}
// The cards with any of the chosen labels or lists
function chosen() {
  const own = new Set(state.lists.filter((l) => tagLists.includes(l.id)).flatMap((l) => l.ids));
  return state.deck.cards.filter((c) => c.labels.some((l) => tagSel.includes(l)) || own.has(c.id));
}
function renderChips() {
  const { topics, grammar } = labelGroups(state.deck.labels), row = $('lib-chips'), left = row.scrollLeft;
  const chip = (cls, attr, on, name) => `<button type="button" class="chip${cls}${on ? ' on' : ''}" aria-pressed="${on}" ${attr}>${esc(name)}</button>`;
  row.innerHTML = chip('', 'data-everything="1"', !tagSel.length && !tagLists.length, t('allCards')) +
    state.lists.map((l) => chip(' star', `data-tlist="${l.id}"`, tagLists.includes(l.id), `★ ${l.name}`)).join('') +
    [...topics, ...grammar].map((l) => chip('', `data-tag="${esc(l)}"`, tagSel.includes(l), labelName(l))).join('');
  row.scrollLeft = left;
}
// "#" lists the labels and the personal lists; the cards that have any of the chosen ones appear below
function renderTags(text) {
  const { deck, lists } = state, q = fold(text), cards = chosen();
  const chip = (cls, attr, label, count) => `<button type="button" class="chip${cls}" ${attr}>${label} <small>${count}</small></button>`;
  const chips = (fold('all').includes(q) ? chip('', 'data-all="1"', '#all', deck.cards.length) : '') +
    lists.filter((l) => tagLists.includes(l.id) || fold(l.name).includes(q)).map((l) =>
      chip(` star${tagLists.includes(l.id) ? ' on' : ''}`, `data-tlist="${l.id}"`, `★ ${esc(l.name)}`, l.ids.length)).join('') +
    deck.labels.filter((l) => tagSel.includes(l) || fold(l).includes(q) || fold(labelName(l)).includes(q)).map((l) =>
      chip(tagSel.includes(l) ? ' on' : '', `data-tag="${esc(l)}"`, `#${esc(labelName(l))}`, deck.cards.filter((c) => c.labels.includes(l)).length)).join('');
  $('search-body').innerHTML = (cards.length ? '' : `<p class="note">${esc(t('tagHint'))}</p>`) + `<div id="tag-chips">${chips}</div>` +
    (cards.length ? head(t('cardsCount', cards.length)) + stack(cards) : '');
}
function drawSearch() {
  stopSound();
  const body = $('search-body'), q = $('q').value.trim(), any = tagSel.length || tagLists.length;
  $('q-clear').hidden = !q;
  $('lib-chips').hidden = q.startsWith('#');
  if (/^#\s*all$/i.test(q)) return renderAll();
  allOrder = null;
  if (q.startsWith('#')) return renderTags(q.slice(1).trim());
  const cards = any ? chosen() : state.deck.cards;
  if (q) {
    const allowed = new Set(cards.map((c) => c.id));
    const found = search(state.searchIndex, q, state.settings.lang, Infinity).filter((r) => allowed.has(r.card.id)).slice(0, 60);
    body.innerHTML = found.length ? found.map(resultRow).join('') : `<p class="snone">${esc(t('noResults'))}</p>`;
    return;
  }
  const recent = any ? [] : state.recentIds.map((id) => state.cardsById.get(id)).filter(Boolean);
  body.innerHTML = (recent.length ? head(t('recentTitle'), `<button type="button" id="recent-clear">${esc(t('clearRecent'))}</button>`) +
    `<div class="chips recents">${recent.map((c) => `<button type="button" class="chip" data-recent="${esc(c.id)}">${esc(c.chars.join(''))}</button>`).join('')}</div>` : '') +
    head(t('cardsCount', cards.length)) + cards.map((card) => resultRow({ card })).join('');
}
function renderSearch() { drawSearch(); fillCards(); }
// Called each time the tab opens (nav.js): the search and the chips are as they were left
export function drawLibrary() {
  tagLists = tagLists.filter((id) => state.lists.some((l) => l.id === id));
  renderChips();
  renderSearch();
}
panel('search', { backdrop: false, closed: () => { stopSound(); $('q').blur(); } });

/* ── Viewer: one card full screen ── */
export function openViewer(c, remember = true) {
  if (remember) {   // a search: it enters the recent ones
    state.recentIds = [c.id, ...state.recentIds.filter((id) => id !== c.id)].slice(0, 5);
    save('recent');
  }
  open('viewer');
  layoutViewer(c);
}
function layoutViewer(c = viewing) {
  stopSound();
  viewing = c;
  const box = $('viewer-card'), availW = $('viewer').clientWidth - 24, availH = $('viewer').clientHeight - 24;
  const r = cardBack(c, availW, availH), scale = Math.min(availW / r.W, availH / r.H);
  box.dataset.card = c.id; box.dataset.lang = r.lang;
  box.style.width = `${Math.floor(r.W * scale)}px`;
  box.style.height = `${Math.floor(r.H * scale)}px`;
  box.innerHTML = r.back;
}
panel('viewer', { closed: () => { stopSound(); viewing = null; } });

/* ── Events ── */
$('btn-lists').addEventListener('click', () => openLists(null));
$('q').addEventListener('input', () => { renderSearch(); $('search-body').scrollTop = 0; });
$('q-clear').addEventListener('click', () => { $('q').value = ''; renderSearch(); $('q').focus(); });
$('lib-chips').addEventListener('click', (e) => {
  const { everything, tag, tlist } = e.target.closest('.chip')?.dataset || {};
  if (everything) { tagSel = []; tagLists = []; }
  else if (tlist) tagLists = toggle(tagLists, tlist);
  else if (tag) tagSel = toggle(tagSel, tag);
  else return;
  drawLibrary();
  $('search-body').scrollTop = 0;
});
$('q').addEventListener('keydown', (e) => { if (e.key === 'Enter' && $('q').value.trim()) $('search-body').querySelector('.srow')?.click(); });
$('search-body').addEventListener('click', (e) => {
  const body = $('search-body'), at = (sel) => e.target.closest(sel);
  if (at('#recent-clear')) { state.recentIds = []; save('recent'); return renderSearch(); }
  if (at('[data-recent]')) return openViewer(state.cardsById.get(at('[data-recent]').dataset.recent), false);
  if (at('[data-all]')) { $('q').value = '#all'; return renderSearch(); }
  if (takeLongPress() || at('.rmark, .mk')) return;
  const tag = at('[data-tag], [data-tlist]');
  if (tag) {
    const top = body.scrollTop;
    if (tag.dataset.tlist) tagLists = toggle(tagLists, tag.dataset.tlist);
    else tagSel = toggle(tagSel, tag.dataset.tag);
    renderChips();
    renderSearch();
    body.scrollTop = top;
    return;
  }
  const rc = at('.rc'), row = at('.srow');
  if (rc && at('.pr')) emit('practice', state.cardsById.get(rc.dataset.card), Number(at('.pr').dataset.char));
  else if (rc && !at('.snd')) { $('q').blur(); openViewer(state.cardsById.get(rc.dataset.card)); }
  else if (row) { $('q').blur(); openViewer(state.cardsById.get(row.dataset.id)); }
});
bindSoundButtons($('search-body'));
bindSoundButtons($('viewer'));
$('viewer-card').addEventListener('click', (e) => {   // the character square of the viewed card: writing practice
  const square = e.target.closest('.pr');
  if (square && viewing) emit('practice', viewing, Number(square.dataset.char));
});
$('search-body').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('.srow')) e.target.click(); });
// Something changed while the library is on screen: redraw it where it was
const redraw = () => { if (isOpen('search')) { const top = $('search-body').scrollTop; drawLibrary(); $('search-body').scrollTop = top; } };
on('list-deleted', (id) => { tagLists = tagLists.filter((x) => x !== id); });
on('lists-changed', redraw);
on('theme', () => { redraw(); if (viewing) layoutViewer(); });
on('show-list', (id) => { $('q').value = ''; tagSel = []; tagLists = [id]; drawLibrary(); $('search-body').scrollTop = 0; });
window.addEventListener('resize', () => setTimeout(() => {
  const q = $('q').value.trim();
  if (isOpen('viewer')) layoutViewer();
  else if (isOpen('search') && q.startsWith('#')) renderSearch();
}, 100));
