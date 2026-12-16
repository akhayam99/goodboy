export type PhraseKind = 'do' | 'ask';

export type PhraseStrength = 'strong' | 'weak';

export type PhraseRead = {
  readonly kind: PhraseKind;
  readonly strength: PhraseStrength;
};

type Params = {
  readonly text: string;
  readonly hasSearchResults: boolean;
  readonly isExactMatch?: boolean;
};

const STRONG_WORD_COUNT = 3;

const LONG_PHRASE_WORD_COUNT = 5;

const ASK_STARTS: ReadonlySet<string> = new Set([
  'what',
  'which',
  'why',
  'how',
  'who',
  'when',
  'where',
  'is',
  'are',
  'can',
  'does',
  'did',
  'cosa',
  'che',
  'quale',
  'quali',
  'perché',
  'perche',
  'come',
  'chi',
  'quando',
  'dove',
  'quanti',
  'quante',
  'qué',
  'cuál',
  'cuáles',
  'cómo',
  'quién',
  'cuándo',
  'dónde',
  'cuántos',
  'quoi',
  'quel',
  'quelle',
  'pourquoi',
  'comment',
  'qui',
  'quand',
  'où',
  'combien',
  'was',
  'welche',
  'welcher',
  'warum',
  'wie',
  'wer',
  'wann',
  'wo',
  'wieviele',
]);

const DO_STARTS: ReadonlySet<string> = new Set([
  'open',
  'go',
  'switch',
  'show',
  'merge',
  'create',
  'start',
  'stop',
  'send',
  'close',
  'run',
  'apri',
  'vai',
  'mostra',
  'crea',
  'avvia',
  'ferma',
  'cambia',
  'unisci',
  'manda',
  'chiudi',
  'abre',
  've',
  'muestra',
  'inicia',
  'para',
  'envía',
  'cierra',
  'ouvre',
  'va',
  'montre',
  'crée',
  'lance',
  'arrête',
  'passe',
  'envoie',
  'ferme',
  'öffne',
  'gehe',
  'zeige',
  'erstelle',
  'starte',
  'stoppe',
  'wechsle',
  'sende',
  'schließe',
]);

type WordsParams = {
  readonly text: string;
};

const wordsOf = ({ text }: WordsParams): ReadonlyArray<string> =>
  text
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word !== '');

export const phraseKindOf = ({
  text,
  hasSearchResults,
  isExactMatch = false,
}: Params): PhraseRead | null => {
  const words = wordsOf({ text });
  const first = words[0];
  if (first === undefined || words.length < 2) {
    return null;
  }
  const isQuestion = text.trim().endsWith('?') || ASK_STARTS.has(first);
  const kind: PhraseKind = isQuestion ? 'ask' : 'do';
  const isStart = isQuestion || DO_STARTS.has(first);
  const isLong = words.length >= STRONG_WORD_COUNT;
  if (isExactMatch) {
    return isStart ? { kind, strength: 'weak' } : null;
  }
  if (!hasSearchResults || (isLong && isStart) || words.length >= LONG_PHRASE_WORD_COUNT) {
    return { kind, strength: 'strong' };
  }
  if (isLong || (words.length >= 2 && isStart)) {
    return { kind, strength: 'weak' };
  }
  return null;
};
