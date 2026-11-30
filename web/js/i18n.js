import { state } from './state.js';
import en from './i18n/en.js';
import es from './i18n/es.js';
import fr from './i18n/fr.js';
import pt from './i18n/pt.js';
import de from './i18n/de.js';
import it from './i18n/it.js';

export const UI = { en, es, fr, pt, de, it };
// The chosen language, else the browser's, else English
export const uiLang = () => {
  const { lang } = state.settings, nav = navigator.language.slice(0, 2);
  return UI[lang] ? lang : UI[nav] ? nav : 'en';
};
export const t = (key, ...args) => { const s = UI[uiLang()][key]; return typeof s === 'function' ? s(...args) : s; };
