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

/* Entry point: loads the deck and the saved data, then starts the study screen */
async function init() {
  let deck;
  try {
    deck = await (await fetch('deck.json', { cache: 'no-cache' })).json();
  } catch {
    applyUiTexts();
    $('hint').textContent = t('loadError');
    return;
  }
  $('version').textContent = `deck ${deck.version}`;
  loadState(deck, { buildIndex });
  applyUiTexts();
  showCard(pickNext(), false);
}
init();

if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
