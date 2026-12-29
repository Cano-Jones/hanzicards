import { $ } from './dom.js';
import { state, read, write } from './state.js';
import { panel, open, close } from './panels.js';

/* "How it works": the gestures. Opens by itself the very first time; later, from Settings */
const KEY = 'hanzicards-intro-v1';   // { seen: true }
panel('intro', { closed: () => write(KEY, { seen: true }) });
$('intro-ok').addEventListener('click', () => close('intro'));
$('btn-intro').addEventListener('click', () => open('intro'));
export const introOnce = () => { if (!read(KEY).seen && !state.history.length && !Object.keys(state.stats).length) open('intro'); };
