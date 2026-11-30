// Tiny DOM and array helpers shared by every module
export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// `list` with `item` added, or removed when it is already there
export const toggle = (list, item) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
