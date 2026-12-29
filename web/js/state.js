/* Everything the app keeps: one shared object, persisted in localStorage */

export const KEYS = {
  settings: 'hanzicards-settings-v1',  // { lang, theme, labels, lists, audio, rate, autoplay, soundFront, voice }
  stats: 'hanzicards-progress-v1',     // { cardId: {ok, ko} }
  sched: 'hanzicards-sched-v1',        // { cardId: {S, last} } memory stability of each card (see scheduler.js)
  history: 'hanzicards-history-v1',    // { log: [[time_ms, cardId, 1 right | 0 wrong], …] } every answer
  lists: 'hanzicards-lists-v1',        // { lists: [{id, name, ids: [cardId, …]}] } personal lists
  recent: 'hanzicards-recent-v1',      // { ids: [cardId, …] } last searches opened, newest first
};
export const read = (key) => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } };
export const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ } };

export const state = {
  deck: null,
  settings: { lang: null, theme: 'auto', labels: [], lists: [], audio: true, rate: 1, autoplay: false, soundFront: false, voice: '' },
  lists: [], stats: {}, sched: {}, history: [], recentIds: [],
  cardsById: new Map(), searchIndex: [],
};

const payload = {
  settings: () => state.settings, stats: () => state.stats, sched: () => state.sched,
  history: () => ({ log: state.history }), lists: () => ({ lists: state.lists }), recent: () => ({ ids: state.recentIds }),
};
// save('stats', 'sched', …): writes those parts of the state
export const save = (...names) => names.forEach((n) => write(KEYS[n], payload[n]()));
export const saveSettings = () => save('settings');

// Loads the saved data, dropping whatever refers to cards or labels that are no longer in the deck
export function loadState(deck, { buildIndex }) {
  const s = state, saved = read(KEYS.settings), ids = new Set(deck.cards.map((c) => c.id));
  s.deck = deck;
  s.cardsById = new Map(deck.cards.map((c) => [c.id, c]));
  s.searchIndex = buildIndex(deck.cards);
  s.lists = (read(KEYS.lists).lists || []).filter((l) => l && l.id && l.name)
    .map((l) => ({ id: l.id, name: l.name, ids: (l.ids || []).filter((id) => ids.has(id)) }));
  Object.assign(s.settings, {
    lang: deck.languages.includes(saved.lang) ? saved.lang : deck.default_lang,
    theme: ['light', 'dark'].includes(saved.theme) ? saved.theme : 'auto',
    labels: (saved.labels || []).filter((l) => deck.labels.includes(l)),
    lists: (saved.lists || []).filter((id) => s.lists.some((l) => l.id === id)),
    audio: saved.audio !== false,
    rate: [1, 0.7, 0.5].includes(saved.rate) ? saved.rate : 1,
    autoplay: saved.autoplay === true,
    soundFront: saved.soundFront === true,
    voice: typeof saved.voice === 'string' ? saved.voice : '',
  });
  s.stats = read(KEYS.stats);
  s.sched = read(KEYS.sched);
  const log = read(KEYS.history).log;
  s.history = Array.isArray(log) ? log : [];
  s.recentIds = (read(KEYS.recent).ids || []).filter((id) => s.cardsById.has(id)).slice(0, 5);
  for (const id of Object.keys(s.stats)) if (!ids.has(id)) delete s.stats[id];   // cards removed from the deck
  for (const id of Object.keys(s.sched)) if (!ids.has(id)) delete s.sched[id];
  if (!Object.keys(s.sched).length) {   // progress from before the scheduler: start the cards already seen at a modest stability
    for (const [id, st] of Object.entries(s.stats)) if (st.ok + st.ko > 0) s.sched[id] = { S: st.ok >= st.ko ? 1 : 0.5, last: Date.now() - 86400000 };
    save('sched');
  }
}

// Forgets all progress (counters, memory state, history)
export function resetProgress() {
  state.stats = {}; state.sched = {}; state.history = [];
  save('stats', 'sched', 'history');
}
