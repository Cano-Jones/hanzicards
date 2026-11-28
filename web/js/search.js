// Character search over deck.json only: hanzi, pinyin (with or without tones) and translations
// in every language of the deck. Pure functions, no DOM, so it can be tested with plain node.

const TONES = { '̄': 1, '́': 2, '̌': 3, '̀': 4 };

// Splits pinyin written without spaces ("tāmen", "Zhōngguó") into syllables.
// Each syllable is {base, tone}; ü is written v ("nǚ" -> "nv"); tone 0 = neutral or unmarked.
const SYLLABLE = /(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?[aeiouv]+(?:ng|n(?![aeiouv])|r(?![aeiouv]))?/y;
function syllables(text) {
  const letters = [], tones = [];
  for (const ch of text.normalize('NFD')) {
    if (TONES[ch]) tones[tones.length - 1] = TONES[ch];
    else if (ch === '\u0308') letters[letters.length - 1] = 'v';
    else if (/[a-z]/i.test(ch)) { letters.push(ch.toLowerCase()); tones.push(0); }
  }
  const word = letters.join(''), out = [];
  let pos = 0;
  while (pos < word.length) {
    SYLLABLE.lastIndex = pos;
    const m = SYLLABLE.exec(word);
    const end = m ? pos + m[0].length : word.length;   // not pinyin: keep the rest as one piece
    out.push({ base: word.slice(pos, end), tone: Math.max(0, ...tones.slice(pos, end)) });
    pos = end;
  }
  return out;
}

// Lowercase and without accents, for translations ("papá" == "papa", "él" == "el")
export const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ß/g, 'ss');

// Variants of a pinyin string: "yī / yāo" has two; each is a list of syllables
function pinyinVariants(py) {
  return py.split('/').map((v) => v.trim().split(/[\s']+/).filter(Boolean).flatMap(syllables)).filter((v) => v.length);
}

export function buildIndex(cards) {
  return cards.map((card, order) => {
    const variants = pinyinVariants(card.pinyin || '').map((syl) => ({
      syl,
      plain: syl.map((s) => s.base).join(''),
      tonal: syl.map((s) => s.base + (s.tone || '')).join(''),
    }));
    const terms = [];   // {lang, text (folded), words}
    for (const [lang, d] of Object.entries(card.lang || {})) {
      for (const part of (d.translation || '').split(/[;,/]/)) {
        const text = fold(part.replace(/\(.*?\)/g, ' ')).replace(/\s+/g, ' ').trim();
        if (text) terms.push({ lang, text, words: text.split(' '), shown: part.trim() });
      }
    }
    return { card, order, chars: card.chars.join(''), variants, terms };
  });
}

// Returns [{card, score, hit}] best first. `hit` says why it matched, for the UI.
export function search(index, query, lang = '', limit = 40) {
  const raw = query.trim();
  if (!raw) return [];
  const out = [];

  if (/[㐀-鿿]/.test(raw)) {
    const q = raw.replace(/\s+/g, '');
    for (const e of index) {
      let score = 0;
      if (e.chars === q) score = 1000;
      else if (e.chars.includes(q)) score = 700;
      else if (q.includes(e.chars)) score = 500;
      if (score) out.push({ e, score, hit: { kind: 'chars' } });
    }
  } else {
    const q = fold(raw);
    const qWords = q.split(/\s+/);
    // Pinyin query: tone marks or digits are optional; v/u/ü are interchangeable
    const qSyl = [];
    for (const [, chunk, digit] of raw.matchAll(/([^\d]*)(\d?)/g)) {
      const found = syllables(chunk.replace(/[\s']+/g, ' ').split(' ').join(''));
      if (digit && found.length && /[1-4]/.test(digit)) found[found.length - 1].tone = Number(digit);
      qSyl.push(...found);
    }
    const hasTone = qSyl.some((s) => s.tone);
    const plainQ = qSyl.map((s) => s.base).join('');
    const tonalQ = qSyl.map((s) => s.base + (s.tone || '')).join('');
    const altQ = plainQ.replace(/u/g, 'v'), altQ2 = plainQ.replace(/v/g, 'u');
    for (const e of index) {
      let score = 0, hit = null;
      const better = (s, h) => { if (s > score) { score = s; hit = h; } };

      // pinyin
      if (plainQ) for (const v of e.variants) {
        const target = hasTone ? v.tonal : v.plain;
        const queries = hasTone ? [tonalQ] : [plainQ, altQ, altQ2];
        for (const pq of queries) {
          if (target === pq) better(1000, { kind: 'pinyin' });
          else if (target.startsWith(pq)) better(800 - Math.min(target.length - pq.length, 40), { kind: 'pinyin' });
          else if (v.syl.some((s) => s.base === pq.replace(/\d/g, ''))) better(650, { kind: 'pinyin' });
          else if (pq.length >= 3 && v.plain.includes(pq.replace(/\d/g, ''))) better(250, { kind: 'pinyin' });
        }
      }

      // translations, every language; the current one counts a little more
      for (const term of e.terms) {
        const bonus = term.lang === lang ? 30 : 0;
        const h = { kind: 'tr', lang: term.lang, text: term.shown };
        if (term.text === q) better(950 + bonus, h);
        else if (qWords.length === 1 && term.words.includes(q)) better(850 + bonus, h);
        else if (term.text.startsWith(q) && q.length >= 3) better(620 + bonus, h);
        else if (qWords.length === 1 && q.length >= 3 && term.words.some((w) => w.startsWith(q))) better(600 + bonus, h);
        else if (q.length >= 3 && term.lang === lang && term.text.includes(q)) better(250 + bonus, h);
      }
      if (score) out.push({ e, score, hit });
    }
  }

  out.sort((a, b) => b.score - a.score || a.e.chars.length - b.e.chars.length || a.e.order - b.e.order);
  return out.slice(0, limit).map(({ e, score, hit }) => ({ card: e.card, score, hit }));
}
