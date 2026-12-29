import { $, esc, toggle } from './dom.js';
import { state, saveSettings } from './state.js';
import { on, emit } from './events.js';
import { t } from './i18n.js';
import { activeCards } from './cards.js';
import { labelName, labelGroups } from './labels.js';
import { refreshStudy } from './study.js';
import { panel, open, close } from './panels.js';

/* What to study: the sheet with the lists and labels, and the buttons (.filter-pill) that show the choice and open it */
const { settings } = state;

export function renderPills() {
  const names = [...state.lists.filter((l) => settings.lists.includes(l.id)).map((l) => `★ ${l.name}`), ...settings.labels.map(labelName)];
  document.querySelectorAll('.filter-pill').forEach((el) => {
    el.querySelector('span').textContent = names.join(', ') || t('allCards');
    el.classList.toggle('on', names.length > 0);
  });
}
function renderFilter() {
  const { deck, lists } = state, { topics, grammar } = labelGroups(deck.labels);
  const chip = (cls, attr, on, name) => `<button type="button" class="chip${cls}${on ? ' on' : ''}" aria-pressed="${on}" ${attr}>${esc(name)}</button>`;
  const group = (title, chips) => (chips.length ? `<div class="lbl">${esc(title)}</div><div class="chips">${chips.join('')}</div>` : '');
  const tags = (names) => names.map((l) => chip('', `data-label="${esc(l)}"`, settings.labels.includes(l), labelName(l)));
  const none = !settings.labels.length && !settings.lists.length;
  $('filter-body').innerHTML = `<div class="chips">${chip('', 'data-everything="1"', none, t('allCards'))}</div>` +
    group(t('myLists'), lists.map((l) => chip(' star', `data-slist="${l.id}"`, settings.lists.includes(l.id), `★ ${l.name}`))) +
    group(t('topics'), tags(topics)) + group(t('grammar'), tags(grammar));
  $('active-count').textContent = t('active', activeCards().length, deck.cards.filter((c) => c.lang[settings.lang]).length);
}
function apply() {
  saveSettings();
  renderFilter();
  renderPills();
  refreshStudy();
  emit('filter');
}

panel('filter');
document.addEventListener('click', (e) => { if (e.target.closest('.filter-pill, #empty-change')) { renderFilter(); open('filter'); } });
$('filter-body').addEventListener('click', (e) => {
  const chip = e.target.closest('.chip');
  if (!chip) return;
  if (chip.dataset.everything) { settings.labels = []; settings.lists = []; }
  else if (chip.dataset.slist) settings.lists = toggle(settings.lists, chip.dataset.slist);
  else settings.labels = toggle(settings.labels, chip.dataset.label);
  const top = $('filter-body').scrollTop;
  apply();
  $('filter-body').scrollTop = top;
});
$('filter-ok').addEventListener('click', () => close('filter'));
on('list-deleted', (id) => { settings.lists = settings.lists.filter((x) => x !== id); apply(); });
on('lists-changed', () => { renderPills(); refreshStudy(); emit('filter'); });
