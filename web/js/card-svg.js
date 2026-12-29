// Draws the two sides of a card as SVG. The layout follows the screen: landscape screens get the
// 7:5 playing-card layout, portrait screens a taller card (640 wide, 920-1320 high) that fills them.
// The size depends only on the screen, never on the card.
// Colors, mountains and fixed texts come from deck.json ("theme"), written by the Python package.

const FONT_CJK = "'Noto Sans SC','Noto Sans CJK SC','PingFang SC','Microsoft YaHei','Hiragino Sans GB',sans-serif";
const FONT_UI = "system-ui,-apple-system,'Segoe UI',Roboto,'Noto Sans',sans-serif";
const MAX_STEPS = 12;
const SQUARE = { '1,1': 250, '2,2': 170, '2,1': 225, '3,3': 144, '3,2': 160, '3,1': 178 };   // by (chars, distinct)
const ROW_GAP = { 1: 8, 2: 8, 3: 6 };
const FIELD_FONT = { 1: [30, 24], 2: [28, 24], 3: [24, 22] };
const IPA_FONT = { 1: 20, 2: 18, 3: 15 };

let C;   // theme colors of the card being drawn
let L;   // fixed texts (labels) in the card language
let SND = {};   // what to add: {back, front} sound buttons, {mark, marked} list bookmark, {tip} faint text on the front

/* ───────────── SVG helpers ───────────── */
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const n2 = (v) => String(Math.round(v * 100) / 100);
let clipId = 0;

// CJK characters take ~1 em, other characters ~0.55 em
const fit = (value, size, maxWidth) => {
  let em = 0;
  for (const ch of String(value).replace(/[{}]/g, '')) em += ch.charCodeAt(0) > 0x2e80 ? 1 : 0.55;
  return Math.min(size, maxWidth / (em || 1));
};

// Text where {a word} between braces is red and bold
function text(x, y, value, size, fill, anchor = 'start', font = FONT_UI) {
  if (!value) return '';
  const parts = String(value).split(/(\{[^}]*\})/).map((p) =>
    p.startsWith('{') && p.endsWith('}') ? `<tspan fill="${C.red}" font-weight="700">${esc(p.slice(1, -1))}</tspan>` : esc(p)
  ).join('');
  return `<text x="${n2(x)}" y="${n2(y)}" font-family="${font}" font-size="${n2(size)}" fill="${fill}" ` +
         `text-anchor="${anchor}" xml:space="preserve">${parts}</text>`;
}
const line = (x1, y1, x2, y2, stroke, dash = '', opacity = 1) =>
  `<line x1="${n2(x1)}" y1="${n2(y1)}" x2="${n2(x2)}" y2="${n2(y2)}" stroke="${stroke}" stroke-opacity="${opacity}"` +
  `${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
const diamond = (cx, cy, r, fill, stroke = '') =>
  `<polygon points="${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}" fill="${fill}"` +
  `${stroke ? ` stroke="${stroke}" stroke-width="2"` : ''}/>`;

function frame(W, H, background = true) {
  const r = 12 / Math.SQRT2;
  let s = (background ? `<rect width="${W}" height="${H}" rx="30" fill="${C.bg}"/>` : '') +
    `<rect x="11" y="11" width="${W - 22}" height="${H - 22}" rx="21" fill="none" stroke="${C.red}" stroke-width="2"/>` +
    `<rect x="17.5" y="17.5" width="${W - 35}" height="${H - 35}" rx="14.5" fill="none" stroke="${C.red}" stroke-opacity=".4"/>`;
  for (const x of [16.5, W - 16.5]) for (const y of [16.5, H - 16.5]) s += diamond(x, y, r, C.red);
  for (const y of [10, H - 10]) s += diamond(W / 2, y, 6.5, C.bg, C.red);
  return s;
}

// Splits `count` strokes into at most 12 consecutive [start, end) steps (one box each)
function groupSteps(count) {
  if (count <= MAX_STEPS) return Array.from({ length: count }, (_, i) => [i, i + 1]);
  const b = Array.from({ length: MAX_STEPS + 1 }, (_, i) => Math.floor((i * count) / MAX_STEPS));
  return b.slice(0, -1).map((s, i) => [s, b[i + 1]]);
}

// A character from its stroke paths; with start/end, strokes in [start, end) are red and later ones omitted
function glyph(paths, cx, cy, size, start, end) {
  const k = size / 1024;
  let g = `<g transform="translate(${n2(cx)},${n2(cy)}) scale(${k.toFixed(5)},${(-k).toFixed(5)}) translate(-512,-388)">`;
  paths.forEach((d, i) => {
    if (end === undefined || i < start) g += `<path d="${d}" fill="${C.ink}"/>`;
    else if (i < end) g += `<path d="${d}" fill="${C.red}"/>`;
  });
  return g + '</g>';
}

// Sound button (Tabler "volume-2", outline): no background; the hit area is larger than the drawing.
// `say` = 'word' or 'example'; the app reads it from data-say. Colors come from the theme.
const SPEAKER = '<path d="M15 8a5 5 0 0 1 0 8"/><path d="M17.7 5a9 9 0 0 1 0 14"/>' +
  '<path d="M6 15h-2a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 1 -1h2l3.5 -4.5a.8 .8 0 0 1 1.5 .5v14a.8 .8 0 0 1 -1.5 .5l-3.5 -4.5"/>';
const speaker = (cx, cy, size, say) => {
  const hit = size * 1.7;
  return `<g class="snd" data-say="${say}" transform="translate(${n2(cx - size / 2)},${n2(cy - size / 2)})" style="cursor:pointer">` +
    `<rect x="${n2(-(hit - size) / 2)}" y="${n2(-(hit - size) / 2)}" width="${n2(hit)}" height="${n2(hit)}" fill="none" pointer-events="all"/>` +
    `<g class="ico" transform="scale(${n2(size / 24)})" fill="none" stroke="${C.sound}" stroke-width="2" ` +
    `stroke-linecap="round" stroke-linejoin="round">${SPEAKER}</g></g>`;
};
// Bookmark button ("add to list"): outline, filled when the card is in some list. `class="mk"`; the app handles it.
const BOOKMARK = '<path d="M18 7v14l-6 -4l-6 4v-14a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4z"/>';
const bookmark = (cx, cy, size) => {
  const hit = size * 1.7, on = SND.marked;
  return `<g class="mk" transform="translate(${n2(cx - size / 2)},${n2(cy - size / 2)})" style="cursor:pointer">` +
    `<rect x="${n2(-(hit - size) / 2)}" y="${n2(-(hit - size) / 2)}" width="${n2(hit)}" height="${n2(hit)}" fill="none" pointer-events="all"/>` +
    `<g class="ico" transform="scale(${n2(size / 24)})" fill="${on ? C.sound_on : 'none'}" stroke="${on ? C.sound_on : C.sound}" stroke-width="2" ` +
    `stroke-linecap="round" stroke-linejoin="round">${BOOKMARK}</g></g>`;
};
const cornerMark = (x, y, w, ls) => {
  const size = ls * 2.2;
  return SND.mark ? bookmark(x + w - size * 0.85 - 8, y + 8 + size / 2, size) : '';
};
// Button in the top-right corner of a box whose label has size `ls`
const cornerSpeaker = (x, y, w, ls, say) => {
  const size = ls * 2.2;
  return SND.back && say ? speaker(x + w - size * 0.85 - 8, y + 8 + size / 2, size, say) : '';
};

const box = (x, y, w, h) =>
  `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}" rx="12" fill="${C.box_fill}" stroke="${C.box_line}"/>`;

// `class="pr"`: tapping it opens the writing practice (the app handles it); `data-char` = position in the word
function charSquare(x, y, size, paths, i) {
  const cx = x + size / 2, cy = y + size / 2;
  return `<g class="pr" data-char="${i}" style="cursor:pointer"><rect x="${x + 1}" y="${y + 1}" width="${size - 2}" height="${size - 2}" fill="${C.paper}" stroke="${C.red}" stroke-width="2"/>` +
    line(x, cy, x + size, cy, C.red, '6,6', 0.5) + line(cx, y, cx, y + size, C.red, '6,6', 0.5) +
    line(x, y, x + size, y + size, C.red, '', 0.28) + line(x + size, y, x, y + size, C.red, '', 0.28) +
    glyph(paths, cx, cy, size * 0.9) + '</g>';
}

// Box with a small label, a centered value (plus IPA below) and a writing line. `ls` = label size.
function field(label, value, x, y, w, h, size, ls, ipa = '', ipaSize = 0, say = '', mark = false) {
  const cx = x + w / 2, top = y + 14 + ls, bottom = y + h - 10;
  size = fit(value, size, w - 28);
  let s = box(x, y, w, h) + text(cx, y + 9 + ls, label, ls, C.label, 'middle') + line(x + 14, bottom, x + w - 14, bottom, C.write_line) +
    cornerSpeaker(x, y, w, ls, say) + (mark ? cornerMark(x, y, w, ls) : '');
  if (!ipa) return s + text(cx, (top + bottom) / 2 + size * 0.35, value, size, C.ink, 'middle');
  ipa = `[${ipa}]`;
  ipaSize = fit(ipa, ipaSize, w - 28);
  const base = top + (bottom - top - (size * 0.75 + 5 + ipaSize * 0.8)) / 2 + size * 0.75;
  return s + text(cx, base, value, size, C.ink, 'middle') + text(cx, base + 5 + ipaSize * 0.8, ipa, ipaSize, C.label, 'middle');
}

// Example box: Chinese, pinyin and translated sentence on three writing lines. `sizes` = [zh, pinyin, text]
function exampleBox(x, y, w, h, ex, ls, sizes) {
  let s = box(x, y, w, h) + text(x + 16, y + 9 + ls, L.example, ls, C.label) + cornerSpeaker(x, y, w, ls, 'example');
  const rowH = (h - (ls + 38)) / 3;
  [[ex.zh, sizes[0], C.ink, FONT_CJK], [ex.pinyin, sizes[1], C.label, FONT_UI], [ex.text, sizes[2], C.ink, FONT_UI]]
    .forEach(([v, size, color, font], i) => {
      const ly = y + ls + 26 + rowH * (i + 1);
      s += line(x + 16, ly, x + w - 16, ly, C.write_line) + text(x + 16, ly - 6, v, fit(v || '', size, w - 32), color, 'start', font);
    });
  return s;
}

// Stroke-order boxes in a grid of `cols` columns; only as many boxes as steps (max 12)
function stepGrid(x, y, cell, cols, paths) {
  const steps = groupSteps(paths.length);
  let s = '';
  steps.forEach(([a, b], i) => {
    const left = x + (i % cols) * (cell + 8), top = y + Math.floor(i / cols) * (cell + 8);
    const mx = left + cell / 2, my = top + cell / 2;
    s += `<rect x="${n2(left)}" y="${n2(top)}" width="${n2(cell)}" height="${n2(cell)}" rx="8" fill="${C.paper}" stroke="${C.box_line}"/>` +
      line(left, my, left + cell, my, C.red, '', 0.22) + line(mx, top, mx, top + cell, C.red, '', 0.22) +
      glyph(paths, mx, my, cell * 0.88, a, b);
  });
  return s;
}

const strokeLabel = (rows, i) => L.strokes + (rows > 1 ? ` · ${L.ordinals[i]} ${L.char}` : '');
const svgWrap = (W, H, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">${body}</svg>`;

/* ───────────── Back side ───────────── */
function backLandscape(v, glyphs) {
  const W = 896, H = 640, PAD = 36;
  const count = v.chars.length, unique = [...new Set(v.chars)], rows = unique.length;
  const square = SQUARE[`${count},${rows}`], gap = ROW_GAP[count], innerW = W - 2 * PAD;
  const cell = (innerW - 11 * 8) / 12, rowH = 16 + gap + cell;
  const rowsY = H - PAD - (rows * rowH + (rows - 1) * gap);

  let s = frame(W, H);
  v.chars.forEach((c, i) => { s += charSquare(PAD + i * (square + 10), PAD, square, glyphs[c] || [], i); });

  const rx = PAD + count * square + (count - 1) * 10 + 16, rw = W - PAD - rx;
  const fieldGap = count === 3 ? 8 : 12, avail = square - fieldGap;
  const pinH = v.ipa && count > 1 ? avail * 0.58 : avail / 2;
  const [pinSize, trSize] = FIELD_FONT[count];
  s += field(v.ipa ? L.pinyin_ipa : L.pinyin, v.pinyin, rx, PAD, rw, pinH, pinSize, 12, v.ipa, IPA_FONT[count], 'word');
  s += field(L.translation, v.translation, rx, PAD + pinH + fieldGap, rw, avail - pinH, trSize, 12, '', 0, '', true);

  const exY = PAD + square + 16, exH = rowsY - 16 - exY, k = Math.min(1.3, Math.max(1, exH / 200));
  s += exampleBox(PAD, exY, innerW, exH, v.example, 12, [24 * k, 15 * k, 15 * k]);
  unique.forEach((c, i) => {
    const y = rowsY + i * (rowH + gap);
    s += text(PAD, y + 12, strokeLabel(rows, i), 12, C.label) + stepGrid(PAD, y + 16 + gap, cell, 12, glyphs[c] || []);
  });
  return { W, H, svg: svgWrap(W, H, s) };
}

// Portrait. The card is always `H` high, whatever it holds: every card has the same size on a given screen. Spare room
// goes to the gaps and the example box; when there is too little (three characters), the stroke boxes get smaller
// (more per row) and the boxes above them tighten just as much as needed.
const mix = (max, min, tight) => max - (max - min) * tight;
function portraitSizes(count, stepCounts, hasIpa, H, PAD, inner) {
  const upper = (tight) => ({ sq: mix({ 1: 230, 2: 200, 3: 168 }[count], { 1: 190, 2: 160, 3: 132 }[count], tight),
    pinH: hasIpa ? mix(134, 108, tight) : mix(98, 82, tight), trH: mix(92, 76, tight), exMin: mix(250, 196, tight), minGap: mix(14, 8, tight) });
  const height = (u) => 2 * PAD + u.sq + u.pinH + u.trH + u.exMin + 4 * u.minGap;
  let size;
  for (let cols = 6; cols <= MAX_STEPS; cols++) {
    const cell = (inner - (cols - 1) * 8) / cols;
    const blocks = stepCounts.map((n) => { const r = Math.ceil((n || MAX_STEPS) / cols); return 34 + r * cell + (r - 1) * 8; });
    const strokesH = blocks.reduce((x, y) => x + y, 0) + (blocks.length - 1) * 10;
    const loose = height(upper(0)) + strokesH, tightest = height(upper(1)) + strokesH;
    const tight = Math.min(1, Math.max(0, (loose - H) / (loose - tightest)));
    size = { cols, cell, blocks, strokesH, ...upper(tight) };
    if (tightest <= H) break;
  }
  return size;
}
function backPortrait(v, glyphs, H) {
  const W = 640, PAD = 32, inner = W - 2 * PAD, exMax = 340;
  const count = v.chars.length, unique = [...new Set(v.chars)];
  const steps = unique.map((c) => groupSteps((glyphs[c] || []).length).length);
  const { cols, cell, blocks, strokesH, sq, pinH, trH, minGap } = portraitSizes(count, steps, Boolean(v.ipa), H, PAD, inner);
  const free = H - 2 * PAD - sq - pinH - trH - strokesH - 4 * minGap;
  const exH = Math.min(exMax, free), gap = minGap + (free - exH) / 4;

  let s = frame(W, H), y = PAD;
  const x0 = (W - (count * sq + (count - 1) * 10)) / 2;
  v.chars.forEach((c, i) => { s += charSquare(x0 + i * (sq + 10), y, sq, glyphs[c] || [], i); });
  y += sq + gap;
  s += field(v.ipa ? L.pinyin_ipa : L.pinyin, v.pinyin, PAD, y, inner, pinH, 46, 18, v.ipa, 26, 'word');
  y += pinH + gap;
  s += field(L.translation, v.translation, PAD, y, inner, trH, 36, 18, '', 0, '', true);
  y += trH + gap;
  s += exampleBox(PAD, y, inner, exH, v.example, 18, [34, 23, 23]);
  y += exH + gap;
  unique.forEach((c, i) => {
    s += text(PAD, y + 16, strokeLabel(unique.length, i), 18, C.label) + stepGrid(PAD, y + 26, cell, cols, glyphs[c] || []);
    y += blocks[i] + 10;
  });
  return { W, H, svg: svgWrap(W, H, s) };
}

/* ───────────── Front side ───────────── */
function front(v, glyphs, theme, W, H) {
  const count = v.chars.length, landscape = W > H, k = W / 896, id = `clip${++clipId}`;
  const size = (landscape ? { 1: 340, 2: 260, 3: 200 } : { 1: 400, 2: 290, 3: 196 })[count];
  const pitch = size + (landscape ? { 1: 0, 2: 24, 3: 10 } : { 1: 0, 2: 10, 3: 6 })[count];
  const cy = landscape ? 300 : H * 0.44;
  const cloud = (x, y, scale) =>
    `<g transform="translate(${n2(x * k)},${n2(y * k)}) scale(${n2(scale * k)})" fill="${C.cloud}">` +
    '<rect x="0" y="26" width="150" height="12" rx="6"/><rect x="26" y="8" width="86" height="12" rx="6"/></g>';
  let s = `<defs><clipPath id="${id}"><rect width="${W}" height="${H}" rx="30"/></clipPath></defs>` +
    `<rect width="${W}" height="${H}" rx="30" fill="${C.bg}"/><g clip-path="url(#${id})">` +
    cloud(78, 78, 1) + cloud(660, 58, 1.13) + cloud(560, 128, 0.7) +
    `<g transform="translate(0,${n2(H - 640 * k)}) scale(${n2(k)})">` +
    theme.mountains.map(([color, d]) => `<path d="${d}" fill="${color}"/>`).join('') + '</g></g>' + frame(W, H, false);
  v.chars.forEach((c, i) => { s += glyph(glyphs[c] || [], W / 2 + (i - (count - 1) / 2) * pitch, cy, size); });
  if (SND.tip) s += `<g opacity=".5">${text(W / 2, H - (landscape ? 34 : 38), SND.tip, landscape ? 17 : 22, C.ink, 'middle')}</g>`;
  if (SND.front) s += speaker(W - 58, H - 58, landscape ? 30 : 38, 'word');
  return svgWrap(W, H, s);
}

/**
 * Both sides of a card for the available area.
 * @param v      {chars, pinyin, ipa, translation, example: {zh, pinyin, text}}
 * @param glyphs character -> stroke paths
 * @param theme  deck.theme ({colors, mountains, labels})
 * @param sound  {back, front, mark, marked, tip}: buttons and faint text to add (see SND)
 * @returns {W, H, back, front}  SVG markup and design size (the card is scaled to fit by the caller)
 */
export function renderCard(v, glyphs, theme, lang, availW, availH, sound = {}) {
  C = theme.colors;
  SND = sound;
  L = theme.labels[lang] || theme.labels.en;
  const landscape = availW / availH >= 1.2;
  const back = landscape ? backLandscape(v, glyphs) : backPortrait(v, glyphs, Math.round(Math.min(1320, Math.max(920, 640 * availH / availW))));
  return { W: back.W, H: back.H, back: back.svg, front: front(v, glyphs, theme, back.W, back.H) };
}
