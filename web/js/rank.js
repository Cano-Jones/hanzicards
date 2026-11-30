import * as sch from './scheduler.js';
import { $, esc, toggle } from './dom.js';
import { state, resetProgress } from './state.js';
import { t, uiLang } from './i18n.js';
import { activeCards, view } from './cards.js';
import { openViewer } from './search-ui.js';
import { panel, open, close } from './panels.js';

/* Card info: summary, sort, quick filters and one row per card (tap to open it) */
const LOW = 0.5;   // below this chance of remembering a card counts as "low"
let sortKey = 'soon', filters = [];

function ago(ms) {
  const rtf = new Intl.RelativeTimeFormat(uiLang(), { numeric: 'auto' }), min = Math.max(0, Math.round(ms / 60000));
  if (min < 60) return rtf.format(-min, 'minute');
  if (min < 1440) return rtf.format(-Math.round(min / 60), 'hour');
  return rtf.format(-Math.round(min / 1440), 'day');
}
const FILTERS = { failed: (x) => x.st.ko > 0, unseen: (x) => !x.n, low: (x) => x.n && x.r < LOW };   // chips add up (any of them)
const ORDERS = {
  soon: (a, b) => b.w - a.w || b.st.ko - a.st.ko,
  missed: (a, b) => b.st.ko - a.st.ko || (b.st.ko / (b.n || 1)) - (a.st.ko / (a.n || 1)) || b.n - a.n,
  low: (a, b) => (a.n ? a.r : 2) - (b.n ? b.r : 2) || b.st.ko - a.st.ko,
  recent: (a, b) => (b.last || 0) - (a.last || 0),
};

function renderRank() {
  const now = Date.now(), { stats, sched } = state;
  const all = activeCards().map((c) => {
    const st = stats[c.id] || { ok: 0, ko: 0 }, s = sched[c.id];
    return { c, st, n: st.ok + st.ko, last: s ? s.last : null, w: sch.weight(s, now), r: sch.retention(s, now) };
  });
  const seen = all.filter((x) => x.n);
  $('rank-sum').textContent = t('rankSum', all.length, seen.length, seen.filter((x) => x.r < LOW).length);
  $('rank-note').textContent = `${t('rankNote')} ${t('rankTap')}`;
  $('rank-sort').innerHTML = Object.keys(ORDERS).map((k) =>
    `<option value="${k}"${k === sortKey ? ' selected' : ''}>${esc(t('sort_' + k))}</option>`).join('');
  $('rank-filters').innerHTML = Object.keys(FILTERS).map((k) =>
    `<button type="button" class="chip${filters.includes(k) ? ' on' : ''}" data-rf="${k}">${esc(t('flt_' + k))}</button>`).join('');
  const rows = (filters.length ? all.filter((x) => filters.some((k) => FILTERS[k](x))) : all).sort(ORDERS[sortKey]);
  $('rank-list').innerHTML = rows.map(({ c, st, n, last, r }) => {
    const cls = r >= 0.8 ? 'hi' : r >= LOW ? 'mid' : 'lo';
    return `<div class="row" data-id="${esc(c.id)}"><div class="hz">${esc(c.chars.join(''))}</div>
      <div><div class="py">${esc(c.pinyin)}</div><div class="tr">${esc(view(c).translation)}</div>
      ${n ? `<div class="meta"><span class="g">✓ ${st.ok}</span> <span class="r">✗ ${st.ko}</span> · ${esc(ago(now - last))}</div>` : ''}</div>
      ${n ? `<div class="pct ${cls}">${Math.round(r * 100)} %</div>` : `<div class="pct none">${esc(t('unseen'))}</div>`}</div>`;
  }).join('');
}
function openRank() { renderRank(); open('rank'); }

panel('rank');
$('btn-rank').addEventListener('click', () => { close('settings'); openRank(); });
$('rank-sort').addEventListener('change', (e) => { sortKey = e.target.value; renderRank(); });
$('rank-filters').addEventListener('click', (e) => {
  const k = e.target.closest('[data-rf]')?.dataset.rf;
  if (k) { filters = toggle(filters, k); renderRank(); }
});
$('rank-list').addEventListener('click', (e) => {
  const row = e.target.closest('.row');
  if (row) openViewer(state.cardsById.get(row.dataset.id), false);   // not a search: it does not enter the search history
});
$('reset').addEventListener('click', () => {
  if (!confirm(t('resetAsk'))) return;
  resetProgress();
  openRank();
});
