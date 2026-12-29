import { state } from './state.js';
import { emit } from './events.js';

/* Light and dark appearance: follows the system unless Settings says otherwise */
const system = window.matchMedia('(prefers-color-scheme: dark)');
export const isDark = () => state.settings.theme === 'dark' || (state.settings.theme === 'auto' && system.matches);
// deck.theme with the colors of the current appearance
export const cardTheme = () => ({ ...state.deck.theme, ...(isDark() ? state.deck.theme.dark : {}) });

export function applyTheme() {
  const dark = isDark();
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]').content = dark ? '#1b1814' : '#b3392f';
}
system.addEventListener('change', () => { if (state.deck && state.settings.theme === 'auto') { applyTheme(); emit('theme'); } });
