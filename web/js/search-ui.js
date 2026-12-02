import { renderCard } from './card-svg.js';
import { search, fold } from './search.js';
import { $, esc, toggle } from './dom.js';
import { state, save } from './state.js';
import { on, emit } from './events.js';
import { t } from './i18n.js';
import { view, cardLang, isMarked } from './cards.js';
import { audioOn, stopSound, bindSoundButtons } from './sound.js';
import { takeLongPress } from './lists.js';
import { panel, open, close } from './panels.js';

/* Search screen (hanzi, pinyin, translations, #labels, #all), recent searches and the full-screen card viewer */
const BOOKMARK_HTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 7v14l-6 -4l-6 4v-14a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4z"/></svg>';
let tagSel = [], tagLists = [], allOrder = null, lazy = null, viewing = null;

function cardBack(c, availW, availH) {
  const lang = cardLang(c);
  return { ...renderCard(view(c, lang), state.deck.glyphs, state.deck.theme, lang, availW, availH, { back: audioOn(), mark: true, marked: isMarked(c.id) }), lang };
}
function resultRow({ card, hit }) {
  const lang = cardLang(card), tr = view(card, lang).translation;
  const why = hit.kind === 'tr' && hit.lang !== lang ? `${hit.lang}: ${hit.text}` : '';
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
// "#" lists the labels and the personal lists; the cards that have any of the chosen ones appear below
function renderTags(text) {
  const { deck, lists } = state, q = fold(text);
  const own = new Set(lists.filter((l) => tagLists.includes(l.id)).flatMap((l) => l.ids));
  const cards = deck.cards.filter((c) => c.labels.some((l) => tagSel.includes(l)) || own.has(c.id));
  const chip = (cls, attr, label, count) => `<button type="button" class="chip${cls}" ${attr}>${label} <small>${count}</small></button>`;
  const chips = (fold('all').includes(q) ? chip('', 'data-all="1"', '#all', deck.cards.length) : '') +
    lists.filter((l) => tagLists.includes(l.id) || fold(l.name).includes(q)).map((l) =>
      chip(` star${tagLists.includes(l.id) ? ' on' : ''}`, `data-tlist="${l.id}"`, `★ ${esc(l.name)}`, l.ids.length)).join('') +
    deck.labels.filter((l) => tagSel.includes(l) || fold(l).includes(q)).map((l) =>
      chip(tagSel.includes(l) ? ' on' : '', `data-tag="${esc(l)}"`, `#${esc(l)}`, deck.cards.filter((c) => c.labels.includes(l)).length)).join('');
  $('search-body').innerHTML = (cards.length ? '' : `<p class="note">${esc(t('tagHint'))}</p>`) + `<div id="tag-chips">${chips}</div>` +
    (cards.length ? head(t('cardsCount', cards.length)) + stack(cards) : '');
}
function drawSearch() {
  stopSound();
  const body = $('search-body'), q = $('q').value.trim();
  if (/^#\s*all$/i.test(q)) return renderAll();
  allOrder = null;
  if (q.startsWith('#')) return renderTags(q.slice(1).trim());
  if (q) {
    const found = search(state.searchIndex, q, state.settings.lang);
    body.innerHTML = found.length ? found.map(resultRow).join('') : `<p class="snone">${esc(t('noResults'))}</p>`;
    return;
  }
  const cards = state.recentIds.map((id) => state.cardsById.get(id)).filter(Boolean);
  body.innerHTML = cards.length ? head(t('recentTitle'), `<button type="button" id="recent-clear">${esc(t('clearRecent'))}</button>`) + stack(cards) : '';
}
function renderSearch() { drawSearch(); fillCards(); }

function openSearch() {
  $('q').value = '';
  tagSel = []; tagLists = [];
  open('search');
  renderSearch();
  $('q').focus();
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
$('btn-search').addEventListener('click', openSearch);
$('q').addEventListener('input', renderSearch);
$('q').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('search-body').querySelector('.srow')?.click(); });
$('search-body').addEventListener('click', (e) => {
  const body = $('search-body'), at = (sel) => e.target.closest(sel);
  if (at('#recent-clear')) { state.recentIds = []; save('recent'); return renderSearch(); }
  if (at('[data-all]')) { $('q').value = '#all'; return renderSearch(); }
  if (takeLongPress() || at('.rmark, .mk')) return;
  const tag = at('[data-tag], [data-tlist]');
  if (tag) {
    const top = body.scrollTop;
    if (tag.dataset.tlist) tagLists = toggle(tagLists, tag.dataset.tlist);
    else tagSel = toggle(tagSel, tag.dataset.tag);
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
on('list-deleted', (id) => { tagLists = tagLists.filter((x) => x !== id); });
window.addEventListener('resize', () => setTimeout(() => {
  const q = $('q').value.trim();
  if (!$('viewer').hidden) layoutViewer();
  else if (!$('search').hidden && (!q || q.startsWith('#'))) renderSearch();
}, 100));
