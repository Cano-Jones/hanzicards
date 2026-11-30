// Download and read the JSON files of the backups and of the exported lists
export function download(name, content) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'hanzicards', format: 1, exported: new Date().toISOString(), ...content })], { type: 'application/json' }));
  a.download = `${name}-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
// undefined: nothing chosen; null: not JSON
export async function readFileJson(input) {
  const file = input.files[0];
  input.value = '';
  if (!file) return undefined;
  try { return JSON.parse(await file.text()); } catch { return null; }
}
export function exportLists(chosen) {
  const slug = chosen.length === 1 ? '-' + (chosen[0].name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 30) || 'list') : 's';
  download(`hanzicards-list${slug}`, { type: 'lists', lists: chosen.map(({ name, ids }) => ({ name, ids })) });
}
