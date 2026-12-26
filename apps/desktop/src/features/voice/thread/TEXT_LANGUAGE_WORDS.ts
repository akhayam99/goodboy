import type { SpokenLanguage } from '../voiceTypes';

const WORDS: Readonly<Record<SpokenLanguage, string>> = {
  it: 'il lo gli dei degli della delle dello nel nella sul sulla dal dalla che chi non è sono hai abbiamo hanno stai stiamo questo questa questi queste quello quella quelli quelle anche ancora già più perché quando dove cosa quale quali quanto quanti quante ma però bene grazie ciao tutto tutti tutte niente nessuna nessuno puoi posso vuoi voglio vorrei fammi dimmi apri aprimi chiudi mostrami fatto fare qui adesso oggi domani ieri settimana sessioni aspetta aspettano dopo prima ti ci uno una alla allo ai al pronta pronto aperta aperto',
  en: 'the and is are was were have has had not you your they them this that these those with from what which when where who how can could would should will do does did i my we our it its there here of to for on at by been being about just only still yet already open today tomorrow yesterday week please thanks okay yes nothing everything ready waiting left',
  es: 'el los las del que y está están estás hay muy pero también porque cuando dónde qué cuál cómo puedes puedo quiero esto esta estos estas eso ahora hoy mañana ayer semana gracias bien todo todos nada abre cierra muéstrame hecho sesiones una por para con más ya mi tu su',
  fr: 'le les des du est sont avec pour dans sur pas ne vous nous je tu il elle ils que qui quoi quand où comment pourquoi mais aussi encore déjà plus très cette ces ce mon ton votre notre ouvre ferme montre merci bonjour oui maintenant demain hier semaine tout tous rien une et',
  de: 'der die das den dem des und ist sind nicht ein eine einen einem mit für auf von zu im am wir ich du sie ihr es was wer wo wann wie warum aber auch noch schon mehr sehr diese dieser dieses öffne zeig mir bitte danke jetzt heute morgen gestern woche alles nichts kein keine',
};

export const TEXT_LANGUAGE_WORDS: ReadonlyMap<SpokenLanguage, ReadonlySet<string>> = new Map(
  (['it', 'en', 'es', 'fr', 'de'] as const).map((language) => [
    language,
    new Set(WORDS[language].split(' ')),
  ]),
);
