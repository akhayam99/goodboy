import { isHeldBack } from './isHeldBack';
import { OPENING_VERBS, SAVE_VERBS, type AskedSaveKind } from './saveVerbs';
import { sentencesOf } from './sentencesOf';
import { wordsOf } from './wordsOf';

export type AskedSave = Readonly<{ sentence: string; kind: AskedSaveKind }>;

type Params = {
  readonly quote: string;
  readonly text: string;
};

type WordsParams = {
  readonly words: ReadonlyArray<string>;
};

type SentenceParams = {
  readonly sentence: string;
};

const POLITE_STARTS: ReadonlyArray<ReadonlyArray<string>> = [
  'can you',
  'could you',
  'would you',
  'will you',
  'please',
  'puoi',
  'potresti',
  'riesci a',
  'puedes',
  'podrias',
  'peux tu',
  'pourrais tu',
  'pouvez vous',
  'tu peux',
  'kannst du',
  'konntest du',
  'konnen sie',
  'pode',
  'podes',
  'poderia',
  'voce pode',
].map((start) => start.split(' '));

const FILLERS: ReadonlySet<string> = new Set(
  'please now then also and so ok hey per favore ora poi e quindi ahora luego y puis et maintenant bitte jetzt dann und agora depois'.split(
    ' ',
  ),
);

const WAITS: ReadonlySet<string> = new Set(
  [
    'first once after check let only ok okay myself soon tomorrow',
    'dopo appena solo soltanto domani despues solo manana apres seulement demain',
    'nach nachdem nur morgen depois somente amanha',
  ].flatMap((line) => line.split(' ')),
);

const NOUN_ENDS: ReadonlySet<string> = new Set(
  'from by is was of says di del della dello dei degli delle de do da von du des'.split(' '),
);

const ARTICLES: ReadonlySet<string> = new Set(
  'a an the un una uno il lo la le el una une ein eine einen um uma'.split(' '),
);

const REPLIES: ReadonlySet<string> = new Set(
  'comment reply commento risposta comentario respuesta commentaire reponse kommentar antwort resposta'.split(
    ' ',
  ),
);

const NEW_TEXT: ReadonlySet<string> = new Set(
  'add write put aggiungi aggiungere scrivi scrivere metti mettere agrega anade escribe ajoute ecris mets schreibe schreib adicione escreva'.split(
    ' ',
  ),
);

const QUOTED = /["\u201c\u201d\u201e\u00ab\u00bb`]|(?:^|\s)['\u2018]/u;
const SAID = /:(?:\s|$)/;
const CLAUSE_BREAK = /[,;]\s|\s(?:and|then|e|poi|y|luego|et|puis|und|dann|depois)\s/iu;

const withoutStartOf = ({ words }: WordsParams): ReadonlyArray<string> => {
  let rest = words;
  for (let hasMore = true; hasMore;) {
    const [first] = rest;
    const polite = POLITE_STARTS.find((start) =>
      start.every((word, index) => rest[index] === word),
    );
    const cut = polite?.length ?? (first !== undefined && FILLERS.has(first) ? 1 : 0);
    rest = rest.slice(cut);
    hasMore = cut > 0;
  }
  return rest;
};

const isPolite = ({ words }: WordsParams): boolean =>
  POLITE_STARTS.some((start) => start.every((word, index) => words[index] === word));

const isNewReply = ({ words }: WordsParams): boolean => {
  const [verb = '', ...rest] = words;
  const noun = ARTICLES.has(rest[0] ?? '') ? rest[1] : rest[0];
  return NEW_TEXT.has(verb) && REPLIES.has(noun ?? '');
};

const kindOfClause = ({ words }: WordsParams): AskedSaveKind | null => {
  const [verb = '', next = ''] = words;
  if (NOUN_ENDS.has(next)) {
    return null;
  }
  if (SAVE_VERBS.publish.has(verb)) {
    return 'publish';
  }
  if (SAVE_VERBS.reply.has(verb) || isNewReply({ words })) {
    return 'reply';
  }
  if (SAVE_VERBS.send.has(verb)) {
    return 'send';
  }
  return SAVE_VERBS.save.has(verb) ? 'save' : null;
};

const askedKindOf = ({ sentence }: SentenceParams): AskedSaveKind | null => {
  const words = wordsOf({ text: sentence });
  const isOnlyAsking = sentence.endsWith('?') && !isPolite({ words });
  const isWaiting = isHeldBack({ words }) || words.some((word) => WAITS.has(word));
  if (isOnlyAsking || isWaiting || QUOTED.test(sentence) || SAID.test(sentence)) {
    return null;
  }
  const clauses = sentence
    .split(CLAUSE_BREAK)
    .map((clause) => withoutStartOf({ words: wordsOf({ text: clause }) }))
    .filter((clause) => clause.length > 0);
  const [opening] = clauses;
  if (opening === undefined) {
    return null;
  }
  const isRequest =
    OPENING_VERBS.has(opening[0] ?? '') || kindOfClause({ words: opening }) !== null;
  const kinds = clauses.flatMap((clause) => kindOfClause({ words: clause }) ?? []);
  return isRequest ? (kinds.filter((kind) => kind !== 'save').at(-1) ?? kinds[0] ?? null) : null;
};

export const askedSaveOf = ({ quote, text }: Params): AskedSave | null => {
  const quoted = wordsOf({ text: quote }).join(' ');
  if (quoted === '') {
    return null;
  }
  const sentence = sentencesOf({ text }).find(
    (candidate) => wordsOf({ text: candidate }).join(' ') === quoted,
  );
  const kind = sentence === undefined ? null : askedKindOf({ sentence });
  return sentence === undefined || kind === null ? null : { sentence, kind };
};
