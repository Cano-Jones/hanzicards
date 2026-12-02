import * as audio from './audio.js';
import { $, esc, toggle } from './dom.js';
import { state, saveSettings } from './state.js';
import { on } from './events.js';
import { t, uiLang } from './i18n.js';
import { activeCards } from './cards.js';
import { audioOn } from './sound.js';
import { refreshStudy } from './study.js';
import { panel, open } from './panels.js';

/* Settings panel: card language, label / list filter, audio. The backup buttons live in backup.js */
const { settings } = state;

// Writes the texts of the chosen interface language into the page
export function applyUiTexts() {
  document.documentElement.lang = uiLang();
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-label]').forEach((el) => { const label = t(el.dataset.i18nLabel).replace(/^[✓✗]\s*/, ''); el.setAttribute('aria-label', label); el.title = label; });
  $('q').placeholder = t('searchPlaceholder');
  $('newlist').placeholder = t('newList');
  $('lists-title').textContent = t('lists');
  $('hint').textContent = '';
}

export function renderAudioSettings() {
  const voices = audio.chineseVoices();
  $('audio-on').checked = settings.audio;
  $('audio-on').disabled = !audio.supported;
  $('audio-opts').hidden = !audioOn();
  $('audio-auto').checked = settings.autoplay;
  $('audio-front').checked = settings.soundFront;
  $('audio-rate').value = String(settings.rate);
  $('audio-voice').innerHTML = `<option value="">${esc(t('voiceAuto'))}</option>` + voices.map((v) =>
    `<option value="${esc(v.voiceURI)}"${v.voiceURI === settings.voice ? ' selected' : ''}>${esc(v.name)} (${esc(v.lang)}${v.localService ? '' : ', ' + esc(t('voiceOnline'))})</option>`).join('');
  $('audio-status').textContent = !audio.supported ? t('audioNone') : voices.length ? t('audioVoices', voices.length) : t('noVoice');
  $('audio-status').hidden = audio.supported && !settings.audio;
}
export function renderSettings() {
  const { deck, lists } = state, names = new Intl.DisplayNames([uiLang()], { type: 'language' });
  $('lang-box').hidden = deck.languages.length < 2;
  $('lang-select').innerHTML = deck.languages.map((l) =>
    `<option value="${esc(l)}"${l === settings.lang ? ' selected' : ''}>${esc(names.of(l) || l)}</option>`).join('');
  $('labels-box').hidden = !deck.labels.length && !lists.length;
  $('label-chips').innerHTML = deck.labels.map((l) =>
    `<button type="button" class="chip${settings.labels.includes(l) ? ' on' : ''}" data-label="${esc(l)}">#${esc(l)}</button>`).join('') +
    lists.map((l) => `<button type="button" class="chip star${settings.lists.includes(l.id) ? ' on' : ''}" data-slist="${l.id}">★ ${esc(l.name)}</button>`).join('');
  renderAudioSettings();
  $('active-count').textContent = t('active', activeCards().length, deck.cards.filter((c) => c.lang[settings.lang]).length);
  // Date of the last update of the app (or of the deck, when run locally), in the device's time zone and the interface language
  const when = deck.stamp ? new Date(deck.stamp) : null;
  $('version').textContent = when && !isNaN(when)
    ? t('deckInfo', when.toLocaleString(uiLang(), { dateStyle: 'medium', timeStyle: 'short' }))
    : '';
}
// A change that alters which cards are active, or how the card looks
function applySettings() {
  saveSettings();
  applyUiTexts();
  renderSettings();
  refreshStudy();
}

panel('settings');
$('btn-settings').addEventListener('click', () => { renderSettings(); open('settings'); });
$('lang-select').addEventListener('change', (e) => { settings.lang = e.target.value; applySettings(); });
$('label-chips').addEventListener('click', (e) => {
  const list = e.target.closest('[data-slist]')?.dataset.slist, label = e.target.dataset.label;
  if (list) settings.lists = toggle(settings.lists, list);
  else if (label) settings.labels = toggle(settings.labels, label);
  else return;
  applySettings();
});
$('labels-clear').addEventListener('click', () => { settings.labels = []; settings.lists = []; applySettings(); });
$('audio-on').addEventListener('change', (e) => { settings.audio = e.target.checked; applySettings(); });
$('audio-front').addEventListener('change', (e) => { settings.soundFront = e.target.checked; applySettings(); });
$('audio-auto').addEventListener('change', (e) => { settings.autoplay = e.target.checked; saveSettings(); });
$('audio-rate').addEventListener('change', (e) => { settings.rate = Number(e.target.value); saveSettings(); });
$('audio-voice').addEventListener('change', (e) => { settings.voice = e.target.value; saveSettings(); });
on('list-deleted', (id) => { settings.lists = settings.lists.filter((x) => x !== id); applySettings(); });
audio.watchVoices(() => { if (!$('settings').hidden) renderAudioSettings(); });
