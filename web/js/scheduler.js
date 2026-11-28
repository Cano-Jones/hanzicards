// Chooses the next card. Every card has a "stability" S (days): how long its memory lasts.
// The chance of still remembering it is R = 2^(-t/S), t = days since it was last seen.
// A card is drawn with a probability proportional to its chance of having been forgotten, (1 - R)^gamma:
// failures shorten S, successes lengthen it (more when the card was almost forgotten), time makes
// the weight grow. No due dates, no queue and no end. Constants tuned with scripts/simulate_scheduling.py.
// Pure functions (no DOM), tested with node.

export const PARAMS = { gamma: 2, wNew: 0.7, floor: 0.02, grow: [1.2, 1.0], fail: 0.3, sMin: 0.5, firstOk: 1.0, firstKo: 0.5 };
const DAY = 86400000;

// state = {S, last} (last in ms) or undefined for a card never seen
export const retention = (state, now) => !state ? 0 : 2 ** (-Math.max(0, now - state.last) / DAY / state.S);

export function weight(state, now, p = PARAMS) {
  if (!state) return p.wNew;
  return Math.max((1 - retention(state, now)) ** p.gamma, p.floor);
}

export function update(state, ok, now, p = PARAMS) {
  if (!state) return { S: ok ? p.firstOk : p.firstKo, last: now };
  const R = retention(state, now);
  const S = ok ? state.S * (p.grow[0] + p.grow[1] * (1 - R)) : Math.max(p.sMin, state.S * p.fail);
  return { S, last: now };
}

// cards: candidates; avoid: ids that just came up; rand: () => [0, 1)
export function pick(cards, states, now, avoid = [], rand = Math.random, p = PARAMS) {
  const pool = cards.filter((c) => !avoid.includes(c.id));
  const list = pool.length ? pool : cards;
  const w = list.map((c) => weight(states[c.id], now, p));
  let r = rand() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < list.length; i++) { r -= w[i]; if (r <= 0) return list[i]; }
  return list[list.length - 1];
}
