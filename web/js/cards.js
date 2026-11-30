import { state } from './state.js';

// Cards of the chosen language that pass the label / personal-list filter
export const activeCards = () => {
  const { deck, lists, settings } = state;
  const own = new Set(lists.filter((l) => settings.lists.includes(l.id)).flatMap((l) => l.ids));
  const any = settings.labels.length || settings.lists.length;
  return deck.cards.filter((c) => c.lang[settings.lang] &&
    (!any || c.labels.some((l) => settings.labels.includes(l)) || own.has(c.id)));
};
// A card in one language, with every field present
export const view = (c, lang = state.settings.lang) => {
  const d = c.lang[lang] || {}, ex = d.example || {};
  return { chars: c.chars, pinyin: c.pinyin, ipa: c.ipa, tts: c.tts || '', translation: d.translation || '',
           example: { zh: ex.zh || '', pinyin: ex.pinyin || '', text: ex.text || '' } };
};
// A card without the chosen language is shown in the deck's default one (or the first it has)
export const cardLang = (c) => c.lang[state.settings.lang] ? state.settings.lang
  : c.lang[state.deck.default_lang] ? state.deck.default_lang : Object.keys(c.lang)[0];
export const isMarked = (id) => state.lists.some((l) => l.ids.includes(id));
