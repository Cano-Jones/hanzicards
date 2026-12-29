import { t } from './i18n.js';

/* Names and groups of the labels of the deck. The names are in i18n/<lang>.js ("tags"); a label without one is shown
   as it is written in cards.json, and counts as a topic unless it is listed here. */
const GRAMMAR = ['nouns', 'verbs', 'adjectives', 'adverbs', 'pronouns', 'questions', 'particles', 'prepositions',
                 'positions', 'conjunctions', 'measure-words', 'phrases'];
export const labelName = (label) => t('tags')[label] || label;
export function labelGroups(labels) {
  const byName = (a, b) => labelName(a).localeCompare(labelName(b));
  return { topics: labels.filter((l) => !GRAMMAR.includes(l)).sort(byName), grammar: labels.filter((l) => GRAMMAR.includes(l)).sort(byName) };
}
