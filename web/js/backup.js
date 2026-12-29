import { $, esc } from './dom.js';
import { state, KEYS, write, save, resetProgress } from './state.js';
import { t } from './i18n.js';
import { download, readFileJson, exportLists } from './files.js';
import { newListId, refreshMarks } from './lists.js';
import { emit } from './events.js';
import { ask, toast } from './dialog.js';
import { panel, open, close } from './panels.js';

/* Backup of everything stored on this device, and import / export of the personal lists (buttons in Settings) */
const BACKUP_KEYS = Object.values(KEYS);

$('data-export').addEventListener('click', () => {
  const data = {};
  for (const key of BACKUP_KEYS) { try { const v = JSON.parse(localStorage.getItem(key)); if (v) data[key] = v; } catch { /* skip */ } }
  download('hanzicards-backup', { data });
});
$('data-import').addEventListener('click', () => $('data-file').click());
$('data-file').addEventListener('change', async (e) => {
  const backup = await readFileJson(e.target);
  if (backup === undefined) return;
  if (!backup || backup.app !== 'hanzicards' || typeof backup.data !== 'object' || !backup.data) return toast(t('importBad'));
  if (!await ask(t('importAsk'), t('importBtn'), true)) return;
  for (const key of BACKUP_KEYS) {
    if (backup.data[key] && typeof backup.data[key] === 'object') write(key, backup.data[key]);
    else try { localStorage.removeItem(key); } catch { /* skip */ }
  }
  location.reload();
});

// Several lists: a window to choose which ones; with a single list it is exported straight away
panel('pick');
$('pick-cancel').addEventListener('click', () => close('pick'));
$('lists-export').addEventListener('click', () => {
  const { lists } = state;
  if (!lists.length) return toast(t('noLists'));
  if (lists.length === 1) return exportLists(lists);
  $('pick-body').innerHTML = lists.map((l) =>
    `<div class="lrow"><input type="checkbox" id="pk-${l.id}" data-pick="${l.id}" checked><label for="pk-${l.id}">${esc(l.name)} <small>${l.ids.length}</small></label></div>`).join('');
  $('pick-ok').disabled = false;
  open('pick');
});
$('pick-body').addEventListener('change', () => { $('pick-ok').disabled = !$('pick-body').querySelector('input:checked'); });
$('pick-ok').addEventListener('click', () => {
  const ids = [...$('pick-body').querySelectorAll('input:checked')].map((i) => i.dataset.pick);
  close('pick');
  exportLists(state.lists.filter((l) => ids.includes(l.id)));
});

// Importing merges: a list with the same name gets the union of the cards
$('lists-import').addEventListener('click', () => $('lists-file').click());
$('lists-file').addEventListener('change', async (e) => {
  const file = await readFileJson(e.target);
  if (file === undefined) return;
  const source = file && file.app === 'hanzicards' ? (file.type === 'lists' ? file.lists : file.data?.[KEYS.lists]?.lists) : null;
  if (!Array.isArray(source)) return toast(t('importBad'));
  const { lists, cardsById } = state;
  let created = 0, merged = 0, added = 0, skipped = 0;
  for (const item of source) {
    const name = String(item?.name || '').trim().slice(0, 40);
    if (!name || !Array.isArray(item.ids)) continue;
    const valid = [...new Set(item.ids.filter((id) => cardsById.has(id)))];
    skipped += new Set(item.ids).size - valid.length;
    const list = lists.find((l) => l.name.toLowerCase() === name.toLowerCase());
    if (list) { const before = list.ids.length; list.ids = [...new Set([...list.ids, ...valid])]; added += list.ids.length - before; merged++; }
    else { lists.push({ id: newListId(), name, ids: valid }); created++; added += valid.length; }
  }
  save('lists');
  refreshMarks();
  emit('lists-changed');
  toast(t('listsImported', created, merged, added, skipped));
});

$('reset').addEventListener('click', async () => {
  if (!await ask(t('resetAsk'), t('reset'), true)) return;
  resetProgress();
  emit('progress-reset');
  toast(t('resetDone'));
});
