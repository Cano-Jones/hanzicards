import { $ } from './dom.js';
import { t } from './i18n.js';
import { panel, open, close } from './panels.js';

/* The app's own questions and messages, instead of the browser's confirm(), prompt() and alert() */
let finish = null, result = null, wantsText = false;

panel('dialog', { closed: () => { const done = finish; finish = null; done?.(result); } });

function show(text, { ok, danger = false, value = null }) {
  finish?.(null);
  result = null;
  wantsText = value !== null;
  $('dialog-text').textContent = text;
  $('dialog-input').hidden = !wantsText;
  $('dialog-input').value = value ?? '';
  $('dialog-ok').textContent = ok;
  $('dialog-ok').classList.toggle('danger', danger);
  $('dialog-cancel').textContent = t('cancel');
  open('dialog');
  if (wantsText) $('dialog-input').select();
  return new Promise((resolve) => { finish = resolve; });
}
// true, or null when it is dismissed
export const ask = (text, ok, danger = false) => show(text, { ok, danger });
// the text written, or null
export const askText = (text, value, ok) => show(text, { ok, value });

const accept = () => { result = wantsText ? $('dialog-input').value : true; close('dialog'); };
$('dialog-ok').addEventListener('click', accept);
$('dialog-cancel').addEventListener('click', () => close('dialog'));
$('dialog-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); accept(); } });

let timer;
export function toast(text) {
  $('toast').textContent = text;
  $('toast').hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => { $('toast').hidden = true; }, 4500);
}
