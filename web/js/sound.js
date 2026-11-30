import * as audio from './audio.js';
import { $ } from './dom.js';
import { state } from './state.js';
import { t } from './i18n.js';
import { view } from './cards.js';

export const audioOn = () => audio.supported && state.settings.audio;
let playing = null, token = 0, hintTimer;
const paint = (el, on) => el && el.querySelector('.ico')?.setAttribute('stroke', state.deck.theme.colors[on ? 'sound_on' : 'sound']);

export function stopSound() {
  token++;
  audio.stop();
  paint(playing, false);
  playing = null;
}
export function flashHint(text) {
  $('hint').textContent = text;
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => { $('hint').textContent = ''; }, 4000);
}
// `el` is the .snd button of a card; the second tap on the one that is sounding stops it
export function play(el, card, lang = state.settings.lang) {
  if (!card) return;
  if (playing === el) return stopSound();
  stopSound();
  const text = el.dataset.say === 'example' ? view(card, lang).example.zh : (card.tts || card.chars.join(''));
  const mine = ++token;
  playing = el;
  paint(el, true);
  const done = (error) => {
    if (mine !== token) return;
    paint(el, false);
    playing = null;
    if (error && !/interrupted|canceled/.test(error)) flashHint(t('noVoice'));
  };
  if (!audio.speak(text, { rate: Number(state.settings.rate) || 1, voiceURI: state.settings.voice, onEnd: done })) done();
}
// Sound buttons of cards shown outside the study screen (stacked cards, viewer): the card is the closest [data-card]
export function bindSoundButtons(host) {
  host.addEventListener('pointerdown', (e) => {
    const button = e.target.closest('.snd'), box = button && button.closest('[data-card]');
    if (!box) return;
    e.preventDefault();
    play(button, state.cardsById.get(box.dataset.card), box.dataset.lang);
  });
}
document.addEventListener('pointerdown', () => { if (audioOn()) audio.warmUp(); }, { once: true });
