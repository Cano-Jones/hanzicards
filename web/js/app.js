import { renderCard } from './card-svg.js';
import * as audio from './audio.js';
import { buildIndex, search, fold } from './search.js';
import * as sch from './scheduler.js';

/* ───────────── UI texts (the card's own texts come from deck.theme) ───────────── */
const UI = {
  en: { ranking: 'Card info', settings: 'Settings', right: '✓ Right', wrong: '✗ Wrong',
        noCards: 'No cards with these settings.',
        language: 'Language of translation and example', labels: 'Labels', all: 'all',
        labelsHelp: 'Pick one or more to study only those cards. With none, all cards are used. You can also look them up by typing # in the search.',
        active: (n, total) => `${n} of ${total} cards active`, rankNote: 'Cards you fail more and have not seen for longer come up more often. The % is the estimated chance you still remember each one.',
        unseen: 'not seen', reset: 'Reset progress', resetAsk: 'Delete all progress (rights and wrongs)?',
        audio: 'Audio', audioOn: 'Sound buttons', audioAuto: 'Read the word when the card flips',
        audioFront: 'Also show the button on the front', audioSpeed: 'Speed', speedNormal: 'Normal', speedSlow: 'Slow',
        speedVerySlow: 'Very slow', audioVoice: 'Voice', voiceAuto: 'Automatic',
        audioVoices: (n) => `${n} Chinese voice${n === 1 ? '' : 's'} found.`,
        noVoice: 'No Chinese voice found. Install one in your system’s text-to-speech settings.',
        voiceOnline: 'online',
        audioNone: 'This browser has no speech synthesis.',
        search: 'Search', searchPlaceholder: 'Hanzi, pinyin, meaning or #label', recentTitle: 'Recent searches', noResults: 'No results', clearRecent: 'Clear',
        cardsCount: (n) => `${n} cards`,
        random: 'random order',
        lists: 'Lists', listsEmpty: 'No lists yet. Create one with the field above.', newList: 'New list', renameAsk: 'New name', deleteAsk: (n) => `Delete the list “${n}”?`,
        data: 'Data', dataHelp: 'A file with your progress, history, lists and settings: a backup, or a way to move to another device.', exportBtn: 'Export', importBtn: 'Import', importAsk: 'Replace the progress, lists and settings on this device with the ones in the file?', importBad: 'That file is not a Hanzi cards backup.',
        exportLists: 'Export lists', importLists: 'Import lists', noLists: 'You have no lists to export.', listsImported: (a, b, c, d) => `Lists: ${a} new, ${b} merged. ${c} cards added${d ? `; ${d} not in your deck` : ''}.`,
        cancel: 'Cancel',
        sort_soon: 'Coming up next', sort_missed: 'Most missed', sort_low: 'Least remembered now', sort_recent: 'Last seen',
        flt_failed: 'Missed', flt_unseen: 'Not seen', flt_low: 'Low (< 50 %)', rankTap: 'Tap a row to open the card.', rankSum: (n, a, b) => `${n} cards · ${a} seen · ${b} low`,
        tagHint: 'Tap one or more labels or lists to see their cards. #all shows every card in random order.',
        loadError: 'Could not load the deck (deck.json).' },
  es: { ranking: 'Info de tarjetas', settings: 'Ajustes', right: '✓ Acerté', wrong: '✗ Fallé',
        noCards: 'No hay cartas con estos ajustes.',
        language: 'Idioma de la traducción y el ejemplo', labels: 'Etiquetas', all: 'todas',
        labelsHelp: 'Elige una o varias para estudiar solo esas cartas. Sin ninguna, salen todas. También puedes verlas escribiendo # en el buscador.',
        active: (n, total) => `${n} de ${total} cartas activas`, rankNote: 'Las tarjetas que más fallas y que hace más que no ves salen con más frecuencia. El % es la probabilidad estimada de que aún la recuerdes.',
        unseen: 'sin ver', reset: 'Reiniciar progreso', resetAsk: '¿Borrar todo el progreso (aciertos y fallos)?',
        audio: 'Audio', audioOn: 'Botones de sonido', audioAuto: 'Leer la palabra al girar la carta',
        audioFront: 'Mostrar también el botón en el anverso', audioSpeed: 'Velocidad', speedNormal: 'Normal', speedSlow: 'Lenta',
        speedVerySlow: 'Muy lenta', audioVoice: 'Voz', voiceAuto: 'Automática',
        audioVoices: (n) => `${n} ${n === 1 ? 'voz china encontrada' : 'voces chinas encontradas'}.`,
        noVoice: 'No hay ninguna voz china. Instala una en los ajustes de texto a voz del sistema.',
        voiceOnline: 'en línea',
        audioNone: 'Este navegador no ofrece síntesis de voz.',
        search: 'Buscar', searchPlaceholder: 'Hanzi, pinyin, significado o #etiqueta', recentTitle: 'Últimas búsquedas', noResults: 'Sin resultados', clearRecent: 'Borrar',
        cardsCount: (n) => `${n} tarjetas`,
        random: 'orden aleatorio',
        lists: 'Listas', listsEmpty: 'Aún no hay listas. Crea una con el campo de arriba.', newList: 'Nueva lista', renameAsk: 'Nuevo nombre', deleteAsk: (n) => `¿Borrar la lista «${n}»?`,
        data: 'Datos', dataHelp: 'Un archivo con tu progreso, historial, listas y ajustes: una copia de seguridad o una forma de pasarlo a otro dispositivo.', exportBtn: 'Exportar', importBtn: 'Importar', importAsk: '¿Reemplazar el progreso, las listas y los ajustes de este dispositivo por los del archivo?', importBad: 'Ese archivo no es una copia de Hanzi cards.',
        exportLists: 'Exportar listas', importLists: 'Importar listas', noLists: 'No tienes listas que exportar.', listsImported: (a, b, c, d) => `Listas: ${a} nuevas, ${b} fusionadas. ${c} tarjetas añadidas${d ? `; ${d} no están en tu mazo` : ''}.`,
        cancel: 'Cancelar',
        sort_soon: 'Próximas a salir', sort_missed: 'Más falladas', sort_low: 'Menos recordadas ahora', sort_recent: 'Últimas vistas',
        flt_failed: 'Falladas', flt_unseen: 'Sin ver', flt_low: 'Bajas (< 50 %)', rankTap: 'Toca una fila para abrir la tarjeta.', rankSum: (n, a, b) => `${n} tarjetas · ${a} vistas · ${b} con recuerdo bajo`,
        tagHint: 'Toca una o varias etiquetas o listas para ver sus tarjetas. #all muestra todas en orden aleatorio.',
        loadError: 'No se pudo cargar el mazo (deck.json).' },
  fr: { ranking: 'Infos des cartes', settings: 'Réglages', right: '✓ Juste', wrong: '✗ Faux',
        noCards: 'Aucune carte avec ces réglages.',
        language: 'Langue de la traduction et de l’exemple', labels: 'Étiquettes', all: 'toutes',
        labelsHelp: 'Choisissez-en une ou plusieurs pour étudier seulement ces cartes. Sans choix, toutes sont utilisées. Vous pouvez aussi les retrouver en tapant # dans la recherche.',
        active: (n, total) => `${n} cartes actives sur ${total}`, rankNote: "Les cartes que vous ratez le plus et que vous n'avez pas vues depuis longtemps reviennent plus souvent. Le % est la probabilité estimée de s'en souvenir encore.",
        unseen: 'pas vue', reset: 'Réinitialiser', resetAsk: 'Effacer toute la progression ?',
        audio: 'Audio', audioOn: 'Boutons de son', audioAuto: 'Lire le mot quand la carte se retourne',
        audioFront: 'Afficher aussi le bouton au recto', audioSpeed: 'Vitesse', speedNormal: 'Normale', speedSlow: 'Lente',
        speedVerySlow: 'Très lente', audioVoice: 'Voix', voiceAuto: 'Automatique',
        audioVoices: (n) => `${n} voix chinoise${n === 1 ? '' : 's'} trouvée${n === 1 ? '' : 's'}.`,
        noVoice: 'Aucune voix chinoise. Installez-en une dans les réglages de synthèse vocale du système.',
        voiceOnline: 'en ligne',
        audioNone: 'Ce navigateur ne propose pas de synthèse vocale.',
        search: 'Rechercher', searchPlaceholder: 'Hanzi, pinyin, sens ou #étiquette', recentTitle: 'Dernières recherches', noResults: 'Aucun résultat', clearRecent: 'Effacer',
        cardsCount: (n) => `${n} cartes`,
        random: 'ordre aléatoire',
        lists: 'Listes', listsEmpty: 'Pas encore de liste. Créez-en une avec le champ ci-dessus.', newList: 'Nouvelle liste', renameAsk: 'Nouveau nom', deleteAsk: (n) => `Supprimer la liste « ${n} » ?`,
        data: 'Données', dataHelp: 'Un fichier avec votre progression, historique, listes et réglages : une sauvegarde, ou un moyen de passer à un autre appareil.', exportBtn: 'Exporter', importBtn: 'Importer', importAsk: 'Remplacer la progression, les listes et les réglages de cet appareil par ceux du fichier ?', importBad: "Ce fichier n'est pas une sauvegarde de Hanzi cards.",
        exportLists: 'Exporter les listes', importLists: 'Importer des listes', noLists: "Vous n'avez aucune liste à exporter.", listsImported: (a, b, c, d) => `Listes : ${a} nouvelles, ${b} fusionnées. ${c} cartes ajoutées${d ? ` ; ${d} absentes de votre paquet` : ''}.`,
        cancel: 'Annuler',
        sort_soon: 'Prochaines à sortir', sort_missed: 'Les plus ratées', sort_low: 'Les moins retenues', sort_recent: 'Dernières vues',
        flt_failed: 'Ratées', flt_unseen: 'Non vues', flt_low: 'Faibles (< 50 %)', rankTap: 'Touchez une ligne pour ouvrir la carte.', rankSum: (n, a, b) => `${n} cartes · ${a} vues · ${b} faibles`,
        tagHint: 'Touchez une ou plusieurs étiquettes ou listes pour voir leurs cartes. #all montre toutes les cartes dans un ordre aléatoire.',
        loadError: 'Impossible de charger le paquet (deck.json).' },
  pt: { ranking: 'Info dos cartões', settings: 'Definições', right: '✓ Acertei', wrong: '✗ Errei',
        noCards: 'Não há cartões com estas definições.',
        language: 'Idioma da tradução e do exemplo', labels: 'Etiquetas', all: 'todas',
        labelsHelp: 'Escolha uma ou várias para estudar só esses cartões. Sem nenhuma, saem todos. Também pode vê-los escrevendo # na pesquisa.',
        active: (n, total) => `${n} de ${total} cartões ativos`, rankNote: 'Os cartões que mais erra e que não vê há mais tempo aparecem com mais frequência. O % é a probabilidade estimada de ainda se lembrar.',
        unseen: 'por ver', reset: 'Repor progresso', resetAsk: 'Apagar todo o progresso (acertos e erros)?',
        audio: 'Áudio', audioOn: 'Botões de som', audioAuto: 'Ler a palavra ao virar o cartão',
        audioFront: 'Mostrar também o botão na frente', audioSpeed: 'Velocidade', speedNormal: 'Normal', speedSlow: 'Lenta',
        speedVerySlow: 'Muito lenta', audioVoice: 'Voz', voiceAuto: 'Automática',
        audioVoices: (n) => `${n} ${n === 1 ? 'voz chinesa encontrada' : 'vozes chinesas encontradas'}.`,
        noVoice: 'Não há nenhuma voz chinesa. Instale uma nas definições de texto para voz do sistema.',
        voiceOnline: 'online',
        audioNone: 'Este navegador não oferece síntese de voz.',
        search: 'Pesquisar', searchPlaceholder: 'Hanzi, pinyin, significado ou #etiqueta', recentTitle: 'Últimas pesquisas', noResults: 'Sem resultados', clearRecent: 'Limpar',
        cardsCount: (n) => `${n} cartões`,
        random: 'ordem aleatória',
        lists: 'Listas', listsEmpty: 'Ainda não há listas. Crie uma no campo acima.', newList: 'Nova lista', renameAsk: 'Novo nome', deleteAsk: (n) => `Apagar a lista “${n}”?`,
        data: 'Dados', dataHelp: 'Um ficheiro com o seu progresso, histórico, listas e definições: uma cópia de segurança ou uma forma de passar para outro dispositivo.', exportBtn: 'Exportar', importBtn: 'Importar', importAsk: 'Substituir o progresso, as listas e as definições deste dispositivo pelos do ficheiro?', importBad: 'Esse ficheiro não é uma cópia do Hanzi cards.',
        exportLists: 'Exportar listas', importLists: 'Importar listas', noLists: 'Não tem listas para exportar.', listsImported: (a, b, c, d) => `Listas: ${a} novas, ${b} fundidas. ${c} cartões adicionados${d ? `; ${d} não estão no seu baralho` : ''}.`,
        cancel: 'Cancelar',
        sort_soon: 'Próximos a sair', sort_missed: 'Mais erradas', sort_low: 'Menos lembradas agora', sort_recent: 'Últimas vistas',
        flt_failed: 'Erradas', flt_unseen: 'Por ver', flt_low: 'Baixas (< 50 %)', rankTap: 'Toque numa linha para abrir o cartão.', rankSum: (n, a, b) => `${n} cartões · ${a} vistos · ${b} com memória baixa`,
        tagHint: 'Toque numa ou mais etiquetas ou listas para ver os seus cartões. #all mostra todos por ordem aleatória.',
        loadError: 'Não foi possível carregar o baralho (deck.json).' },
  de: { ranking: 'Karteninfo', settings: 'Einstellungen', right: '✓ Richtig', wrong: '✗ Falsch',
        noCards: 'Keine Karten mit diesen Einstellungen.',
        language: 'Sprache der Übersetzung und des Beispiels', labels: 'Labels', all: 'alle',
        labelsHelp: 'Wähle eines oder mehrere, um nur diese Karten zu lernen. Ohne Auswahl kommen alle Karten. Du findest sie auch, indem du # in die Suche tippst.',
        active: (n, total) => `${n} von ${total} Karten aktiv`, rankNote: 'Karten, die du öfter falsch hast und länger nicht gesehen hast, kommen häufiger. Das % ist die geschätzte Wahrscheinlichkeit, dass du sie noch weißt.',
        unseen: 'nicht gesehen', reset: 'Fortschritt zurücksetzen', resetAsk: 'Gesamten Fortschritt (Richtige und Falsche) löschen?',
        audio: 'Audio', audioOn: 'Ton-Schaltflächen', audioAuto: 'Wort beim Umdrehen der Karte vorlesen',
        audioFront: 'Schaltfläche auch auf der Vorderseite zeigen', audioSpeed: 'Geschwindigkeit', speedNormal: 'Normal', speedSlow: 'Langsam',
        speedVerySlow: 'Sehr langsam', audioVoice: 'Stimme', voiceAuto: 'Automatisch',
        audioVoices: (n) => `${n} chinesische Stimme${n === 1 ? '' : 'n'} gefunden.`,
        noVoice: 'Keine chinesische Stimme gefunden. Installiere eine in den Text-zu-Sprache-Einstellungen des Systems.',
        voiceOnline: 'online',
        audioNone: 'Dieser Browser bietet keine Sprachausgabe.',
        search: 'Suchen', searchPlaceholder: 'Hanzi, Pinyin, Bedeutung oder #Label', recentTitle: 'Letzte Suchen', noResults: 'Keine Ergebnisse', clearRecent: 'Löschen',
        cardsCount: (n) => `${n} Karten`,
        random: 'zufällige Reihenfolge',
        lists: 'Listen', listsEmpty: 'Noch keine Listen. Lege oben eine an.', newList: 'Neue Liste', renameAsk: 'Neuer Name', deleteAsk: (n) => `Liste „${n}“ löschen?`,
        data: 'Daten', dataHelp: 'Eine Datei mit Fortschritt, Verlauf, Listen und Einstellungen: ein Backup oder der Weg auf ein anderes Gerät.', exportBtn: 'Exportieren', importBtn: 'Importieren', importAsk: 'Fortschritt, Listen und Einstellungen auf diesem Gerät durch die der Datei ersetzen?', importBad: 'Diese Datei ist kein Hanzi-cards-Backup.',
        exportLists: 'Listen exportieren', importLists: 'Listen importieren', noLists: 'Du hast keine Listen zum Exportieren.', listsImported: (a, b, c, d) => `Listen: ${a} neu, ${b} zusammengeführt. ${c} Karten hinzugefügt${d ? `; ${d} nicht in deinem Deck` : ''}.`,
        cancel: 'Abbrechen',
        sort_soon: 'Als Nächstes', sort_missed: 'Am häufigsten falsch', sort_low: 'Am wenigsten erinnert', sort_recent: 'Zuletzt gesehen',
        flt_failed: 'Falsch', flt_unseen: 'Ungesehen', flt_low: 'Niedrig (< 50 %)', rankTap: 'Tippe auf eine Zeile, um die Karte zu öffnen.', rankSum: (n, a, b) => `${n} Karten · ${a} gesehen · ${b} niedrig`,
        tagHint: 'Tippe auf ein oder mehrere Labels oder Listen, um ihre Karten zu sehen. #all zeigt alle Karten in zufälliger Reihenfolge.',
        loadError: 'Das Kartenset (deck.json) konnte nicht geladen werden.' },
  it: { ranking: 'Info carte', settings: 'Impostazioni', right: '✓ Giusto', wrong: '✗ Sbagliato',
        noCards: 'Nessuna carta con queste impostazioni.',
        language: 'Lingua della traduzione e dell’esempio', labels: 'Etichette', all: 'tutte',
        labelsHelp: 'Scegline una o più per studiare solo quelle carte. Senza scelta, escono tutte. Puoi anche trovarle scrivendo # nella ricerca.',
        active: (n, total) => `${n} carte attive su ${total}`, rankNote: 'Le carte che sbagli di più e che non vedi da più tempo escono più spesso. Il % è la probabilità stimata di ricordarle ancora.',
        unseen: 'non vista', reset: 'Azzera i progressi', resetAsk: 'Eliminare tutti i progressi (giuste e sbagliate)?',
        audio: 'Audio', audioOn: 'Pulsanti audio', audioAuto: 'Leggi la parola quando la carta si gira',
        audioFront: 'Mostra il pulsante anche sul fronte', audioSpeed: 'Velocità', speedNormal: 'Normale', speedSlow: 'Lenta',
        speedVerySlow: 'Molto lenta', audioVoice: 'Voce', voiceAuto: 'Automatica',
        audioVoices: (n) => `${n} ${n === 1 ? 'voce cinese trovata' : 'voci cinesi trovate'}.`,
        noVoice: 'Nessuna voce cinese trovata. Installane una nelle impostazioni di sintesi vocale del sistema.',
        voiceOnline: 'online',
        audioNone: 'Questo browser non offre la sintesi vocale.',
        search: 'Cerca', searchPlaceholder: 'Hanzi, pinyin, significato o #etichetta', recentTitle: 'Ultime ricerche', noResults: 'Nessun risultato', clearRecent: 'Cancella',
        cardsCount: (n) => `${n} carte`,
        random: 'ordine casuale',
        lists: 'Liste', listsEmpty: 'Ancora nessuna lista. Creane una nel campo qui sopra.', newList: 'Nuova lista', renameAsk: 'Nuovo nome', deleteAsk: (n) => `Eliminare la lista «${n}»?`,
        data: 'Dati', dataHelp: 'Un file con progressi, cronologia, liste e impostazioni: un backup o un modo per passare a un altro dispositivo.', exportBtn: 'Esporta', importBtn: 'Importa', importAsk: 'Sostituire progressi, liste e impostazioni di questo dispositivo con quelli del file?', importBad: 'Quel file non è un backup di Hanzi cards.',
        exportLists: 'Esporta liste', importLists: 'Importa liste', noLists: 'Non hai liste da esportare.', listsImported: (a, b, c, d) => `Liste: ${a} nuove, ${b} unite. ${c} carte aggiunte${d ? `; ${d} non sono nel tuo mazzo` : ''}.`,
        cancel: 'Annulla',
        sort_soon: 'Prossime a uscire', sort_missed: 'Più sbagliate', sort_low: 'Meno ricordate ora', sort_recent: 'Ultime viste',
        flt_failed: 'Sbagliate', flt_unseen: 'Non viste', flt_low: 'Basse (< 50 %)', rankTap: 'Tocca una riga per aprire la carta.', rankSum: (n, a, b) => `${n} carte · ${a} viste · ${b} basse`,
        tagHint: 'Tocca una o più etichette o liste per vedere le loro carte. #all mostra tutte le carte in ordine casuale.',
        loadError: 'Impossibile caricare il mazzo (deck.json).' },
};

/* ───────────── State ───────────── */
const STATS_KEY = 'hanzicards-progress-v1';   // { cardId: {ok, ko, w} }
const SCHED_KEY = 'hanzicards-sched-v1';        // { cardId: {S, last} } memory stability of each card (see scheduler.js)
const HISTORY_KEY = 'hanzicards-history-v1';    // { log: [[time_ms, cardId, 1 right | 0 wrong], …] } every answer
const LISTS_KEY = 'hanzicards-lists-v1';        // { lists: [{id, name, ids: [cardId, …]}] } personal lists
const RECENT_KEY = 'hanzicards-recent-v1';      // { ids: [cardId, …] } last searches opened, newest first
const SETTINGS_KEY = 'hanzicards-settings-v1';  // { lang, labels, audio, rate, autoplay, soundFront, voice }
const read = (key) => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ } };

let lists = [];
let sched = {}, history = [];
let deck, stats = {}, settings = { lang: null, labels: [], lists: [], audio: true, rate: 1, autoplay: false, soundFront: false, voice: '' };
let current = null, flipped = false, recent = [];

const $ = (id) => document.getElementById(id);
const cardEl = $('card'), stage = $('stage');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const uiLang = () => (UI[settings.lang] ? settings.lang : UI[navigator.language.slice(0, 2)] ? navigator.language.slice(0, 2) : 'en');
const t = (key, ...args) => { const s = UI[uiLang()][key]; return typeof s === 'function' ? s(...args) : s; };

const activeCards = () => {
  const own = new Set(lists.filter((l) => settings.lists.includes(l.id)).flatMap((l) => l.ids));
  const any = settings.labels.length || settings.lists.length;
  return deck.cards.filter((c) => c.lang[settings.lang] &&
    (!any || c.labels.some((l) => settings.labels.includes(l)) || own.has(c.id)));
};
const view = (c, lang = settings.lang) => {
  const d = c.lang[lang] || {}, ex = d.example || {};
  return { chars: c.chars, pinyin: c.pinyin, ipa: c.ipa, tts: c.tts || '', translation: d.translation || '',
           example: { zh: ex.zh || '', pinyin: ex.pinyin || '', text: ex.text || '' } };
};

// Every answer: counters for the ranking, the card's memory state and the history log
function record(id, right) {
  const now = Date.now(), st = stats[id] || (stats[id] = { ok: 0, ko: 0 });
  st[right ? 'ok' : 'ko']++;
  sched[id] = sch.update(sched[id], right, now);
  history.push([now, id, right ? 1 : 0]);
  write(STATS_KEY, stats); write(SCHED_KEY, sched); write(HISTORY_KEY, { log: history });
}
function pickNext() {
  const cards = activeCards();
  if (!cards.length) return null;
  return sch.pick(cards, sched, Date.now(), recent.slice(-Math.min(2, cards.length - 1)));
}

/* ───────────── Sound ───────────── */
const audioOn = () => audio.supported && settings.audio;
let playing = null, token = 0, hintTimer;
const paint = (el, on) => el && el.querySelector('.ico')?.setAttribute('stroke', deck.theme.colors[on ? 'sound_on' : 'sound']);
function stopSound() {
  token++;
  audio.stop();
  paint(playing, false);
  playing = null;
}
function flashHint(text) {
  $('hint').textContent = text;
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => { $('hint').textContent = ''; }, 4000);
}
// `el` is a .snd button of a card (the study card by default); the second tap on the one sounding stops it
function play(el, card = current, lang = settings.lang) {
  if (!card) return;
  if (playing === el) return stopSound();
  stopSound();
  const text = el.dataset.say === 'example' ? view(card, lang).example.zh : (card.tts || card.chars.join(''));
  const mine = ++token;
  playing = el;
  paint(el, true);
  const done = (error) => {
    if (mine !== token) return;
    paint(el, false);
    playing = null;
    if (error && !/interrupted|canceled/.test(error)) flashHint(t('noVoice'));
  };
  if (!audio.speak(text, { rate: Number(settings.rate) || 1, voiceURI: settings.voice, onEnd: done })) done();
}

document.addEventListener('pointerdown', () => { if (audioOn()) audio.warmUp(); }, { once: true });

/* ───────────── Card display ───────────── */
function applyUiTexts() {
  document.documentElement.lang = uiLang();
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-label]').forEach((el) => { const label = t(el.dataset.i18nLabel).replace(/^[✓✗]\s*/, ''); el.setAttribute('aria-label', label); el.title = label; });
  $('q').placeholder = t('searchPlaceholder');
  $('newlist').placeholder = t('newList');
  $('lists-title').textContent = t('lists');
  $('hint').textContent = '';
}

function layout() {
  stopSound();
  if (!current) return;
  const cs = getComputedStyle(stage);
  const availW = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const availH = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  if (availW < 50 || availH < 50) return;
  const card = renderCard(view(current), deck.glyphs, deck.theme, settings.lang, availW, availH,
    { back: audioOn(), front: audioOn() && settings.soundFront, mark: true, marked: isMarked(current.id) });
  const scale = Math.min(availW / card.W, availH / card.H);
  cardEl.style.width = `${Math.floor(card.W * scale)}px`;
  cardEl.style.height = `${Math.floor(card.H * scale)}px`;
  $('face-front').innerHTML = card.front;
  $('face-back').innerHTML = card.back;
}

function setFlipped(value) {
  flipped = value;
  cardEl.classList.toggle('flipped', value);
  $('ok').disabled = $('ko').disabled = !value;
  $('hint').textContent = '';
  if (value && settings.autoplay && audioOn()) {
    const button = $('face-back').querySelector('.snd[data-say="word"]');
    if (button) play(button);
  }
}

function showCard(card, animate = true) {
  cardEl.style.display = card ? '' : 'none';
  current = card;
  if (card) cardEl.dataset.card = card.id;
  if (!card) { setFlipped(false); $('hint').textContent = t('noCards'); return; }
  recent = [...recent, card.id].slice(-6);
  // Come back to the front instantly: with the flip animation running, the new card's answer would show for a moment
  cardEl.classList.add('reset');
  cardEl.classList.remove('leaving', 'snap', 'flipped', 'entering');
  cardEl.style.transform = '';
  setFlipped(false);
  layout();
  void cardEl.offsetWidth;
  cardEl.classList.remove('reset');
  if (animate) { void cardEl.offsetWidth; cardEl.classList.add('entering'); }
}

function answer(right) {
  if (!flipped || !current) return;
  record(current.id, right);
  const dir = right ? 1 : -1;
  cardEl.classList.remove('dragging', 'snap', 'entering');
  cardEl.classList.add('leaving');
  cardEl.style.transform = `translateX(${dir * window.innerWidth}px) rotate(${dir * 20}deg)`;
  setTimeout(() => showCard(pickNext()), 280);
}

/* ───────────── Gestures: tap flips; dragging a flipped card right/left answers ───────────── */
let drag = null, dragX = 0;
cardEl.addEventListener('pointerdown', (e) => {
  if (cardEl.classList.contains('leaving')) return;
  const button = e.target.closest('.snd');
  if (button) { play(button); return; }   // a sound button neither flips nor drags the card
  if (e.target.closest('.mk')) return;     // nor does the list bookmark (opened on click)
  drag = { x: e.clientX, moved: false };
  cardEl.setPointerCapture(e.pointerId);
  cardEl.classList.remove('snap', 'entering');
  cardEl.classList.add('dragging');
});
cardEl.addEventListener('pointermove', (e) => {
  if (!drag) return;
  dragX = e.clientX - drag.x;
  if (Math.abs(dragX) > 8) drag.moved = true;
  if (!drag.moved) return;
  cardEl.style.transform = `translateX(${dragX}px) rotate(${dragX / 25}deg)`;
  const progress = Math.min(1, Math.abs(dragX) / 90);
  $('badge-ok').style.opacity = flipped && dragX > 0 ? progress : 0;
  $('badge-ko').style.opacity = flipped && dragX < 0 ? progress : 0;
});
function endDrag() {
  if (!drag) return;
  const { moved } = drag;
  drag = null;
  cardEl.classList.remove('dragging');
  $('badge-ok').style.opacity = $('badge-ko').style.opacity = 0;
  if (!moved) return setFlipped(!flipped);
  if (flipped && Math.abs(dragX) > Math.max(70, cardEl.clientWidth * 0.22)) return answer(dragX > 0);
  cardEl.classList.add('snap');
  cardEl.style.transform = '';
}
cardEl.addEventListener('pointerup', endDrag);
cardEl.addEventListener('pointercancel', endDrag);
$('ok').addEventListener('click', () => answer(true));
$('ko').addEventListener('click', () => answer(false));

let resizeTimer;
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(layout, 80); });
window.addEventListener('orientationchange', () => setTimeout(layout, 200));
window.addEventListener('keydown', (e) => {
  const panel = ['pick', 'lists', 'viewer', 'search', 'rank', 'settings'].map($).find((p) => !p.hidden);
  if (panel) {
    if (e.key === 'Escape') panel.id === 'pick' ? closePick() : panel.id === 'lists' ? closeLists() : panel.id === 'viewer' ? closeViewer() : panel.id === 'search' ? closeSearch() : (panel.hidden = true);
    else if (e.key === 'Enter' && e.target === $('q')) { const first = $('search-body').querySelector('.srow'); if (first) first.click(); }
    return;
  }
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setFlipped(!flipped); }
  else if (e.key === 'ArrowRight') answer(true);
  else if (e.key === 'ArrowLeft') answer(false);
});

/* ───────────── Personal lists ───────────── */
const BOOKMARK_HTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 7v14l-6 -4l-6 4v-14a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4z"/></svg>';
const isMarked = (id) => lists.some((l) => l.ids.includes(id));
const newListId = () => 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const saveLists = () => write(LISTS_KEY, { lists });
let sheetCard = null;

// Repaints every bookmark on screen (study card, stacked cards, viewer, result rows) after a change
function refreshMarks() {
  const colors = deck.theme.colors;
  document.querySelectorAll('.mk').forEach((el) => {
    const id = el.closest('[data-card]')?.dataset.card, on = id && isMarked(id), ico = el.querySelector('.ico');
    ico.setAttribute('fill', on ? colors.sound_on : 'none');
    ico.setAttribute('stroke', on ? colors.sound_on : colors.sound);
  });
  document.querySelectorAll('.rmark').forEach((el) => el.classList.toggle('on', isMarked(el.dataset.mark)));
}
function renderSheet() {
  $('lists-body').innerHTML = lists.length ? lists.map((l) =>
    `<div class="lrow"><input type="checkbox" id="lk-${l.id}" data-list="${l.id}"${l.ids.includes(sheetCard.id) ? ' checked' : ''}>
     <label for="lk-${l.id}">${esc(l.name)} <small>${l.ids.length}</small></label>
     <button type="button" data-exp="${l.id}" aria-label="⤓">⤓</button><button type="button" data-ren="${l.id}" aria-label="✎">✎</button><button type="button" data-del="${l.id}" aria-label="🗑">🗑</button></div>`).join('')
    : `<p class="note">${esc(t('listsEmpty'))}</p>`;
}
function openLists(card) {
  if (!card) return;
  sheetCard = card;
  $('newlist').value = '';
  renderSheet();
  $('lists').hidden = false;
}
function closeLists() { $('lists').hidden = true; sheetCard = null; refreshMarks(); }
function addList() {
  const name = $('newlist').value.trim().slice(0, 40);
  if (!name || lists.some((l) => l.name.toLowerCase() === name.toLowerCase())) return;
  lists.push({ id: newListId(), name, ids: [sheetCard.id] });
  saveLists();
  $('newlist').value = '';
  renderSheet();
  refreshMarks();
}
$('newlist-add').addEventListener('click', addList);
$('newlist').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addList(); } });
$('lists-body').addEventListener('change', (e) => {
  const list = lists.find((l) => l.id === e.target.dataset.list);
  if (!list) return;
  list.ids = e.target.checked ? [...list.ids, sheetCard.id] : list.ids.filter((id) => id !== sheetCard.id);
  saveLists();
  renderSheet();
  refreshMarks();
});
$('lists-body').addEventListener('click', (e) => {
  const ren = e.target.closest('[data-ren]'), del = e.target.closest('[data-del]'), exp = e.target.closest('[data-exp]');
  if (exp) exportLists([lists.find((l) => l.id === exp.dataset.exp)]);
  else if (ren) {
    const list = lists.find((l) => l.id === ren.dataset.ren), name = (prompt(t('renameAsk'), list.name) || '').trim().slice(0, 40);
    if (name && !lists.some((l) => l !== list && l.name.toLowerCase() === name.toLowerCase())) { list.name = name; saveLists(); renderSheet(); }
  } else if (del) {
    const list = lists.find((l) => l.id === del.dataset.del);
    if (!confirm(t('deleteAsk', list.name))) return;
    lists = lists.filter((l) => l !== list);
    tagLists = tagLists.filter((id) => id !== list.id);
    settings.lists = settings.lists.filter((id) => id !== list.id);
    saveLists();
    applySettings();
    renderSheet();
    refreshMarks();
  }
});
$('lists-close').addEventListener('click', closeLists);
$('lists').addEventListener('click', (e) => { if (e.target === $('lists')) closeLists(); });
// The bookmark of a card (SVG, drawn in the card) or of a result row opens the sheet
document.addEventListener('click', (e) => {
  const mk = e.target.closest('.mk'), rm = e.target.closest('.rmark');
  if (mk) openLists(cardsById.get(mk.closest('[data-card]')?.dataset.card));
  else if (rm) openLists(cardsById.get(rm.dataset.mark));
});
// Long press on a result row, a stacked card or the viewer opens the sheet too
let press = null, suppress = false;
const cancelPress = () => { if (press) clearTimeout(press.timer); press = null; };
for (const host of [$('search-body'), $('viewer')]) {
  host.addEventListener('contextmenu', (e) => e.preventDefault());
  host.addEventListener('pointerdown', (e) => {
    suppress = false;
    const el = e.target.closest('.rc, .srow, #viewer-card');
    if (!el || e.target.closest('.snd, .mk, .rmark')) return;
    press = { x: e.clientX, y: e.clientY, timer: setTimeout(() => {
      suppress = true; press = null;
      openLists(cardsById.get(el.dataset.card || el.dataset.id));
    }, 550) };
  });
  host.addEventListener('pointermove', (e) => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) cancelPress(); });
  for (const ev of ['pointerup', 'pointercancel', 'scroll']) host.addEventListener(ev, cancelPress, true);
}

/* ───────────── Search: hanzi, pinyin and translations, only inside the deck ───────────── */
let searchIndex = [], recentIds = [], cardsById = new Map();
// A card without the chosen language is shown in the deck's default one (or the first it has)
const cardLang = (c) => c.lang[settings.lang] ? settings.lang
  : c.lang[deck.default_lang] ? deck.default_lang : Object.keys(c.lang)[0];

function cardBack(c, availW, availH) {
  const lang = cardLang(c);
  return { ...renderCard(view(c, lang), deck.glyphs, deck.theme, lang, availW, availH, { back: audioOn(), mark: true, marked: isMarked(c.id) }), lang };
}
function resultRow({ card, hit }) {
  const lang = cardLang(card), tr = view(card, lang).translation;
  const why = hit.kind === 'tr' && hit.lang !== lang ? `${hit.lang}: ${hit.text}` : '';
  return `<div class="srow" role="button" tabindex="0" data-id="${esc(card.id)}"><span class="hz">${esc(card.chars.join(''))}</span>
    <span><div class="py">${esc(card.pinyin)}</div><div class="tr">${esc(tr)}</div></span><span class="why">${esc(why)}</span>
    <button type="button" class="rmark${isMarked(card.id) ? ' on' : ''}" data-mark="${esc(card.id)}" aria-label="${esc(t('lists'))}">${BOOKMARK_HTML}</button></div>`;
}
const stackWidth = () => Math.min($('search-body').clientWidth - 24, 460);
// Cards stacked in their landscape layout, whatever the screen. Only empty frames of the right size
// are written here; fillCards() draws each card when it gets close to the visible area.
function stack(cards) {
  const w = stackWidth(), probe = cardBack(cards[0], w, w / 1.5), h = Math.round(w * probe.H / probe.W);
  return cards.map((c) => `<div class="rc" data-card="${esc(c.id)}" style="width:${w}px;height:${h}px"></div>`).join('');
}
let lazy = null;
function fillCards() {
  if (lazy) lazy.disconnect();
  lazy = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      lazy.unobserve(target);
      const w = parseInt(target.style.width, 10), r = cardBack(cardsById.get(target.dataset.card), w, w / 1.5);
      target.dataset.lang = r.lang;
      target.innerHTML = r.back;
    }
  }, { root: $('search-body'), rootMargin: '700px 0px' });
  $('search-body').querySelectorAll('.rc').forEach((el) => lazy.observe(el));
}
// "#" lists the labels; the cards that have any of the chosen ones appear below
let tagSel = [], tagLists = [], allOrder = null;
// "#all": every card in random order (reshuffled each time it is typed, not on every redraw)
function renderAll() {
  if (!allOrder) {
    allOrder = [...deck.cards];
    for (let i = allOrder.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [allOrder[i], allOrder[j]] = [allOrder[j], allOrder[i]]; }
  }
  $('search-body').innerHTML = `<div class="shead"><span>${esc(t('cardsCount', allOrder.length))} · ${esc(t('random'))}</span></div>` + stack(allOrder);
}
function renderTags(text) {
  const shown = deck.labels.filter((l) => tagSel.includes(l) || fold(l).includes(fold(text)));
  const allChip = fold('all').includes(fold(text)) ? `<button type="button" class="chip" data-all="1">#all <small>${deck.cards.length}</small></button>` : '';
  const own = new Set(lists.filter((l) => tagLists.includes(l.id)).flatMap((l) => l.ids));
  const shownLists = lists.filter((l) => tagLists.includes(l.id) || fold(l.name).includes(fold(text)));
  const cards = deck.cards.filter((c) => c.labels.some((l) => tagSel.includes(l)) || own.has(c.id));
  $('search-body').innerHTML = (cards.length ? '' : `<p class="note">${esc(t('tagHint'))}</p>`) + `<div id="tag-chips">${allChip}${shownLists.map((l) =>
    `<button type="button" class="chip star${tagLists.includes(l.id) ? ' on' : ''}" data-tlist="${l.id}">★ ${esc(l.name)} <small>${l.ids.length}</small></button>`).join('')}${shown.map((l) =>
    `<button type="button" class="chip${tagSel.includes(l) ? ' on' : ''}" data-tag="${esc(l)}">#${esc(l)} <small>${deck.cards.filter((c) => c.labels.includes(l)).length}</small></button>`).join('')}</div>` +
    (cards.length ? `<div class="shead"><span>${esc(t('cardsCount', cards.length))}</span></div>` + stack(cards) : '');
}
function renderSearch() { drawSearch(); fillCards(); }
function drawSearch() {
  stopSound();
  const body = $('search-body'), q = $('q').value.trim();
  if (/^#\s*all$/i.test(q)) return renderAll();
  allOrder = null;
  if (q.startsWith('#')) return renderTags(q.slice(1).trim());
  if (q) {
    const found = search(searchIndex, q, settings.lang);
    body.innerHTML = found.length ? found.map(resultRow).join('') : `<p class="snone">${esc(t('noResults'))}</p>`;
    return;
  }
  const cards = recentIds.map((id) => cardsById.get(id)).filter(Boolean);
  if (!cards.length) { body.innerHTML = ''; return; }
  body.innerHTML = `<div class="shead"><span>${esc(t('recentTitle'))}</span><button type="button" id="recent-clear">${esc(t('clearRecent'))}</button></div>` + stack(cards);
}
function openSearch() {
  $('q').value = '';
  tagSel = []; tagLists = [];
  $('search').hidden = false;
  renderSearch();
  $('q').focus();
}
function closeSearch() { stopSound(); $('search').hidden = true; $('q').blur(); }

function openViewer(c, remember = true) {
  if (remember) {
    recentIds = [c.id, ...recentIds.filter((id) => id !== c.id)].slice(0, 5);
    write(RECENT_KEY, { ids: recentIds });
  }
  $('viewer').hidden = false;
  layoutViewer(c);
}
let viewing = null;
function layoutViewer(c = viewing) {
  stopSound();
  viewing = c;
  const box = $('viewer-card');
  const availW = $('viewer').clientWidth - 24, availH = $('viewer').clientHeight - 24;
  const r = cardBack(c, availW, availH);
  const scale = Math.min(availW / r.W, availH / r.H);
  box.dataset.card = c.id; box.dataset.lang = r.lang;
  box.style.width = `${Math.floor(r.W * scale)}px`;
  box.style.height = `${Math.floor(r.H * scale)}px`;
  box.innerHTML = r.back;
}
function closeViewer() { stopSound(); $('viewer').hidden = true; viewing = null; }

$('btn-search').addEventListener('click', openSearch);
$('search-close').addEventListener('click', closeSearch);
$('viewer-close').addEventListener('click', closeViewer);
$('viewer').addEventListener('click', (e) => { if (e.target === $('viewer')) closeViewer(); });
$('q').addEventListener('input', renderSearch);
$('search-body').addEventListener('click', (e) => {
  if (e.target.closest('#recent-clear')) { recentIds = []; write(RECENT_KEY, { ids: [] }); return renderSearch(); }
  if (e.target.closest('[data-all]')) { $('q').value = '#all'; return renderSearch(); }
  if (suppress) { suppress = false; return; }
  if (e.target.closest('.rmark, .mk')) return;
  const tag = e.target.closest('[data-tag], [data-tlist]');
  if (tag) {
    const top = $('search-body').scrollTop;
    if (tag.dataset.tlist) tagLists = tagLists.includes(tag.dataset.tlist) ? tagLists.filter((x) => x !== tag.dataset.tlist) : [...tagLists, tag.dataset.tlist];
    else tagSel = tagSel.includes(tag.dataset.tag) ? tagSel.filter((x) => x !== tag.dataset.tag) : [...tagSel, tag.dataset.tag];
    renderSearch();
    $('search-body').scrollTop = top;
    return;
  }
  const rc = e.target.closest('.rc');
  if (rc && !e.target.closest('.snd')) { $('q').blur(); return openViewer(cardsById.get(rc.dataset.card)); }
  const row = e.target.closest('.srow');
  if (row) { $('q').blur(); openViewer(cardsById.get(row.dataset.id)); }
});
// Sound buttons of the stacked recent cards and of the viewer
for (const host of [$('search-body'), $('viewer')]) {
  host.addEventListener('pointerdown', (e) => {
    const button = e.target.closest('.snd'), box = button && button.closest('[data-card]');
    if (!box) return;
    e.preventDefault();
    play(button, cardsById.get(box.dataset.card), box.dataset.lang);
  });
}
window.addEventListener('resize', () => setTimeout(() => {
  if (!$('viewer').hidden) layoutViewer();
  else if (!$('search').hidden && (!$('q').value.trim() || $('q').value.trim().startsWith('#'))) renderSearch();
}, 100));

/* ───────────── Ranking panel ───────────── */
// ── Card info: summary, sort, quick filters and one row per card (tap to open it) ──
let rankSort = 'soon', rankFilters = [];
const LOW = 0.5;
function ago(ms) {
  const rtf = new Intl.RelativeTimeFormat(uiLang(), { numeric: 'auto' }), min = Math.max(0, Math.round(ms / 60000));
  if (min < 60) return rtf.format(-min, 'minute');
  if (min < 1440) return rtf.format(-Math.round(min / 60), 'hour');
  return rtf.format(-Math.round(min / 1440), 'day');
}
function renderRank() {
  const now = Date.now();
  const all = activeCards().map((c) => {
    const st = stats[c.id] || { ok: 0, ko: 0 }, state = sched[c.id], n = st.ok + st.ko;
    return { c, st, n, last: state ? state.last : null, w: sch.weight(state, now), r: sch.retention(state, now) };
  });
  const seen = all.filter((x) => x.n), low = seen.filter((x) => x.r < LOW);
  $('rank-sum').textContent = t('rankSum', all.length, seen.length, low.length);
  $('rank-note').textContent = `${t('rankNote')} ${t('rankTap')}`;
  $('rank-sort').innerHTML = ['soon', 'missed', 'low', 'recent'].map((k) =>
    `<option value="${k}"${k === rankSort ? ' selected' : ''}>${esc(t('sort_' + k))}</option>`).join('');
  $('rank-filters').innerHTML = ['failed', 'unseen', 'low'].map((k) =>
    `<button type="button" class="chip${rankFilters.includes(k) ? ' on' : ''}" data-rf="${k}">${esc(t('flt_' + k))}</button>`).join('');
  const keep = { failed: (x) => x.st.ko > 0, unseen: (x) => !x.n, low: (x) => x.n && x.r < LOW };   // chips add up (any of them)
  let rows = rankFilters.length ? all.filter((x) => rankFilters.some((k) => keep[k](x))) : all;
  const order = {
    soon: (a, b) => b.w - a.w || b.st.ko - a.st.ko,
    missed: (a, b) => b.st.ko - a.st.ko || (b.st.ko / (b.n || 1)) - (a.st.ko / (a.n || 1)) || b.n - a.n,
    low: (a, b) => (a.n ? a.r : 2) - (b.n ? b.r : 2) || b.st.ko - a.st.ko,
    recent: (a, b) => (b.last || 0) - (a.last || 0),
  }[rankSort];
  rows = [...rows].sort(order);
  $('rank-list').innerHTML = rows.map(({ c, st, n, last, r }) => {
    const pct = Math.round(r * 100), cls = r >= 0.8 ? 'hi' : r >= LOW ? 'mid' : 'lo';
    return `<div class="row" data-id="${esc(c.id)}"><div class="hz">${esc(c.chars.join(''))}</div>
      <div><div class="py">${esc(c.pinyin)}</div><div class="tr">${esc(view(c).translation)}</div>
      ${n ? `<div class="meta"><span class="g">✓ ${st.ok}</span> <span class="r">✗ ${st.ko}</span> · ${esc(ago(now - last))}</div>` : ''}</div>
      ${n ? `<div class="pct ${cls}">${pct} %</div>` : `<div class="pct none">${esc(t('unseen'))}</div>`}</div>`;
  }).join('');
}
function openRank() {
  renderRank();
  $('rank').hidden = false;
}
$('rank-sort').addEventListener('change', (e) => { rankSort = e.target.value; renderRank(); });
$('rank-filters').addEventListener('click', (e) => {
  const k = e.target.closest('[data-rf]')?.dataset.rf;
  if (!k) return;
  rankFilters = rankFilters.includes(k) ? rankFilters.filter((x) => x !== k) : [...rankFilters, k];
  renderRank();
});
$('rank-list').addEventListener('click', (e) => {
  const row = e.target.closest('.row');
  if (row) openViewer(cardsById.get(row.dataset.id), false);   // not a search: it does not enter the search history
});
$('btn-rank').addEventListener('click', () => { $('settings').hidden = true; openRank(); });
$('rank-close').addEventListener('click', () => { $('rank').hidden = true; });
$('rank').addEventListener('click', (e) => { if (e.target === $('rank')) $('rank').hidden = true; });
$('reset').addEventListener('click', () => {
  if (!confirm(t('resetAsk'))) return;
  stats = {}; sched = {}; history = [];
  write(STATS_KEY, stats); write(SCHED_KEY, sched); write(HISTORY_KEY, { log: history });
  openRank();
});

/* ───────────── Settings panel: card language and label filter ───────────── */
function renderSettings() {
  const names = new Intl.DisplayNames([uiLang()], { type: 'language' });
  $('lang-box').hidden = deck.languages.length < 2;
  $('lang-select').innerHTML = deck.languages.map((l) =>
    `<option value="${esc(l)}"${l === settings.lang ? ' selected' : ''}>${esc(names.of(l) || l)}</option>`).join('');
  $('labels-box').hidden = !deck.labels.length && !lists.length;
  $('label-chips').innerHTML = deck.labels.map((l) =>
    `<button type="button" class="chip${settings.labels.includes(l) ? ' on' : ''}" data-label="${esc(l)}">#${esc(l)}</button>`).join('') +
    lists.map((l) => `<button type="button" class="chip star${settings.lists.includes(l.id) ? ' on' : ''}" data-slist="${l.id}">★ ${esc(l.name)}</button>`).join('');
  renderAudioSettings();
  $('active-count').textContent = t('active', activeCards().length, deck.cards.filter((c) => c.lang[settings.lang]).length);
}
function renderAudioSettings() {
  const voices = audio.chineseVoices();
  $('audio-on').checked = settings.audio;
  $('audio-on').disabled = !audio.supported;
  $('audio-opts').hidden = !audioOn();
  $('audio-auto').checked = settings.autoplay;
  $('audio-front').checked = settings.soundFront;
  $('audio-rate').value = String(settings.rate);
  $('audio-voice').innerHTML = `<option value="">${esc(t('voiceAuto'))}</option>` + voices.map((v) =>
    `<option value="${esc(v.voiceURI)}"${v.voiceURI === settings.voice ? ' selected' : ''}>${esc(v.name)} (${esc(v.lang)}${v.localService ? '' : ', ' + esc(t('voiceOnline'))})</option>`).join('');
  $('audio-status').textContent = !audio.supported ? t('audioNone') : voices.length ? t('audioVoices', voices.length) : t('noVoice');
  $('audio-status').hidden = audio.supported && !settings.audio;
}
function applySettings() {
  write(SETTINGS_KEY, settings);
  applyUiTexts();
  renderSettings();
  if (current && activeCards().some((c) => c.id === current.id)) layout();
  else showCard(pickNext());
}
$('btn-settings').addEventListener('click', () => { renderSettings(); $('settings').hidden = false; });
$('settings-close').addEventListener('click', () => { $('settings').hidden = true; });
$('settings').addEventListener('click', (e) => { if (e.target === $('settings')) $('settings').hidden = true; });
$('lang-select').addEventListener('change', (e) => { settings.lang = e.target.value; applySettings(); });
$('label-chips').addEventListener('click', (e) => {
  const own = e.target.closest('[data-slist]');
  if (own) {
    const id = own.dataset.slist;
    settings.lists = settings.lists.includes(id) ? settings.lists.filter((x) => x !== id) : [...settings.lists, id];
    return applySettings();
  }
  const label = e.target.dataset.label;
  if (!label) return;
  settings.labels = settings.labels.includes(label) ? settings.labels.filter((l) => l !== label) : [...settings.labels, label];
  applySettings();
});
$('labels-clear').addEventListener('click', () => { settings.labels = []; settings.lists = []; applySettings(); });
$('audio-on').addEventListener('change', (e) => { settings.audio = e.target.checked; applySettings(); });
$('audio-auto').addEventListener('change', (e) => { settings.autoplay = e.target.checked; write(SETTINGS_KEY, settings); });
$('audio-front').addEventListener('change', (e) => { settings.soundFront = e.target.checked; applySettings(); });
$('audio-rate').addEventListener('change', (e) => { settings.rate = Number(e.target.value); write(SETTINGS_KEY, settings); });
$('audio-voice').addEventListener('change', (e) => { settings.voice = e.target.value; write(SETTINGS_KEY, settings); });

/* ───────────── Backup: export / import everything stored on this device ───────────── */
const BACKUP_KEYS = [SETTINGS_KEY, STATS_KEY, SCHED_KEY, HISTORY_KEY, LISTS_KEY, RECENT_KEY];
function download(name, content) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'hanzicards', format: 1, exported: new Date().toISOString(), ...content })], { type: 'application/json' }));
  a.download = `${name}-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const readFileJson = async (input) => {
  const file = input.files[0];
  input.value = '';
  if (!file) return undefined;
  try { return JSON.parse(await file.text()); } catch { return null; }
};
$('data-export').addEventListener('click', () => {
  const data = {};
  for (const key of BACKUP_KEYS) { try { const v = JSON.parse(localStorage.getItem(key)); if (v) data[key] = v; } catch { /* skip */ } }
  download('hanzicards-backup', { data });
});
$('data-import').addEventListener('click', () => $('data-file').click());
$('data-file').addEventListener('change', async (e) => {
  const backup = await readFileJson(e.target);
  if (backup === undefined) return;
  if (!backup || backup.app !== 'hanzicards' || typeof backup.data !== 'object' || !backup.data) return alert(t('importBad'));
  if (!confirm(t('importAsk'))) return;
  for (const key of BACKUP_KEYS) {
    if (backup.data[key] && typeof backup.data[key] === 'object') write(key, backup.data[key]);
    else try { localStorage.removeItem(key); } catch { /* skip */ }
  }
  location.reload();
});

// Only the personal lists: a small file to share or keep; importing merges (same name = union of cards)
function exportLists(chosen) {
  const slug = chosen.length === 1 ? '-' + (chosen[0].name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 30) || 'list') : 's';
  download(`hanzicards-list${slug}`, { type: 'lists', lists: chosen.map(({ name, ids }) => ({ name, ids })) });
}
// Several lists: a window to choose which ones; with a single list it is exported straight away
$('lists-export').addEventListener('click', () => {
  if (!lists.length) return alert(t('noLists'));
  if (lists.length === 1) return exportLists(lists);
  $('pick-body').innerHTML = lists.map((l) =>
    `<div class="lrow"><input type="checkbox" id="pk-${l.id}" data-pick="${l.id}" checked><label for="pk-${l.id}">${esc(l.name)} <small>${l.ids.length}</small></label></div>`).join('');
  $('pick-ok').disabled = false;
  $('pick').hidden = false;
});
$('pick-body').addEventListener('change', () => { $('pick-ok').disabled = !$('pick-body').querySelector('input:checked'); });
$('pick-ok').addEventListener('click', () => {
  const ids = [...$('pick-body').querySelectorAll('input:checked')].map((i) => i.dataset.pick);
  $('pick').hidden = true;
  exportLists(lists.filter((l) => ids.includes(l.id)));
});
const closePick = () => { $('pick').hidden = true; };
$('pick-cancel').addEventListener('click', closePick);
$('pick-close').addEventListener('click', closePick);
$('pick').addEventListener('click', (e) => { if (e.target === $('pick')) closePick(); });
$('lists-import').addEventListener('click', () => $('lists-file').click());
$('lists-file').addEventListener('change', async (e) => {
  const file = await readFileJson(e.target);
  if (file === undefined) return;
  const source = file && file.app === 'hanzicards' ? (file.type === 'lists' ? file.lists : file.data?.[LISTS_KEY]?.lists) : null;
  if (!Array.isArray(source)) return alert(t('importBad'));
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
  saveLists();
  renderSettings();
  refreshMarks();
  alert(t('listsImported', created, merged, added, skipped));
});

/* ───────────── Start ───────────── */
async function init() {
  try {
    deck = await (await fetch('deck.json', { cache: 'no-cache' })).json();
  } catch {
    applyUiTexts();
    $('hint').textContent = t('loadError');
    return;
  }
  $('version').textContent = `deck ${deck.version}`;
  const saved = read(SETTINGS_KEY);
  settings.lang = deck.languages.includes(saved.lang) ? saved.lang : deck.default_lang;
  lists = (read(LISTS_KEY).lists || []).filter((l) => l && l.id && l.name).map((l) => ({ id: l.id, name: l.name, ids: (l.ids || []).filter((id) => deck.cards.some((c) => c.id === id)) }));
  settings.labels = (saved.labels || []).filter((l) => deck.labels.includes(l));
  settings.lists = (saved.lists || []).filter((id) => lists.some((l) => l.id === id));
  settings.audio = saved.audio !== false;
  settings.rate = [1, 0.7, 0.5].includes(saved.rate) ? saved.rate : 1;
  settings.autoplay = saved.autoplay === true;
  settings.soundFront = saved.soundFront === true;
  settings.voice = typeof saved.voice === 'string' ? saved.voice : '';
  audio.watchVoices(() => { if (!$('settings').hidden) renderAudioSettings(); });
  stats = read(STATS_KEY);
  sched = read(SCHED_KEY);
  history = Array.isArray(read(HISTORY_KEY).log) ? read(HISTORY_KEY).log : [];
  searchIndex = buildIndex(deck.cards);
  cardsById = new Map(deck.cards.map((c) => [c.id, c]));
  recentIds = (read(RECENT_KEY).ids || []).filter((id) => cardsById.has(id)).slice(0, 5);
  const ids = new Set(deck.cards.map((c) => c.id));
  for (const id of Object.keys(stats)) if (!ids.has(id)) delete stats[id];   // cards removed from the deck
  for (const id of Object.keys(sched)) if (!ids.has(id)) delete sched[id];
  if (!Object.keys(sched).length) {   // progress from before the scheduler: start the cards already seen at a modest stability
    for (const [id, st] of Object.entries(stats)) if (st.ok + st.ko > 0) sched[id] = { S: st.ok >= st.ko ? 1 : 0.5, last: Date.now() - 86400000 };
    write(SCHED_KEY, sched);
  }
  applyUiTexts();
  showCard(pickNext(), false);
}
init();

if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
