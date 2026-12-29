import { buildIndex } from './search.js';
import { $ } from './dom.js';
import { state, loadState } from './state.js';
import { t } from './i18n.js';
import { applyUiTexts } from './settings.js';
import { showCard, pickNext } from './study.js';
import './lists.js';
import './search-ui.js';
import './rank.js';
import './backup.js';
import './practice.js';
import './nav.js';
import { introOnce } from './intro.js';
import { applyTheme } from './theme.js';

/* Entry point: loads the deck and the saved data, then starts the study screen */
async function init() {
  let deck;
  try {
    deck = await (await fetch('deck.json', { cache: 'no-cache' })).json();
  } catch {
    applyUiTexts();
    $('empty').hidden = false;
    $('empty').textContent = t('loadError');
    return;
  }
  // build.json is written when the site is published (time of the commit); locally there is none, so the deck's date is used
  const build = await fetch('build.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  deck.stamp = build?.updated || deck.updated;
  loadState(deck, { buildIndex });
  applyTheme();
  applyUiTexts();
  showCard(pickNext(), false);
  introOnce();
}
init();

if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
