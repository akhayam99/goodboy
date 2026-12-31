import { LAST_MARKS, WRITTEN_ADDRESS } from './addressMarks';
import { isWaiting } from './isWaiting';
import { NAMED_FILE, PAGE_ADDRESS, PLACE_WORDS } from './placeWords';
import { pointsAtPage } from './pointsAtPage';
import {
  ADD_VERBS,
  ATTACH_VERBS,
  OPENING_VERBS,
  SAVE_VERBS,
  WRITE_VERBS,
  type AskedSaveKind,
} from './saveVerbs';
import { sentencesOf } from './sentencesOf';
import { wordSetOf } from './wordSetOf';
import { wordsOf } from './wordsOf';

export type AskedSave = Readonly<{ sentence: string; kind: AskedSaveKind; hasFiles: boolean }>;

type Params = {
  readonly quote: string;
  readonly text: string;
};

type TextParams = Pick<Params, 'text'>;

type WordsParams = {
  readonly words: ReadonlyArray<string>;
};

type SentenceParams = {
  readonly sentence: string;
  readonly canBeIt: boolean;
};

type BeforeParams = TextParams & Pick<SentenceParams, 'sentence'>;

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

const FILLERS = wordSetOf({
  lines: [
    'please now then also and so ok hey per favore ora poi e quindi ahora luego y puis et',
    'maintenant bitte jetzt dann und agora depois',
  ],
});

const NOUN_ENDS = wordSetOf({
  lines: ['from by is was of says di del della dello dei degli delle de do da von du des'],
});

const REPLIES = wordSetOf({
  lines: ['comment reply commento risposta comentario respuesta commentaire reponse kommentar'],
});

const QUOTED = /["\u201c\u201d\u201e\u00ab\u00bb`]|(?:^|\s)['\u2018]/u;
const SAID = /:(?:\s|$)/;
const CLAUSE_BREAK = /[,;]\s|\s(?:and|then|e|poi|y|luego|et|puis|und|dann|depois)\s/iu;
const FILE_NAME = /(?<![\w./-])[\w-]+\.[a-z][a-z0-9]{0,7}(?![\w/-])/gi;

const { article, elsewhere, thing } = PLACE_WORDS;

const markedTextOf = ({ text }: TextParams): string =>
  text
    .replaceAll(
      WRITTEN_ADDRESS,
      (address) => `${PAGE_ADDRESS}${LAST_MARKS.exec(address)?.[0] ?? ''}`,
    )
    .replaceAll(FILE_NAME, NAMED_FILE);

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
  const noun = article.has(rest[0] ?? '') ? rest[1] : rest[0];
  return (ADD_VERBS.has(verb) || WRITE_VERBS.has(verb)) && REPLIES.has(noun ?? '');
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

const isGivingFiles = ({ words }: WordsParams): boolean => {
  const [verb = ''] = words;
  return ATTACH_VERBS.has(verb) || (ADD_VERBS.has(verb) && words.some((word) => thing.has(word)));
};

const clausesOf = ({ text }: TextParams): ReadonlyArray<ReadonlyArray<string>> => {
  const clauses: Array<ReadonlyArray<string>> = [];
  for (const piece of text.split(CLAUSE_BREAK)) {
    const words = withoutStartOf({ words: wordsOf({ text: piece }) });
    const last = clauses.at(-1);
    if (last !== undefined && article.has(words[0] ?? '')) {
      clauses[clauses.length - 1] = [...last, ...words];
      continue;
    }
    if (words.length > 0) {
      clauses.push(words);
    }
  }
  return clauses;
};

const requestIn = ({ sentence, canBeIt }: SentenceParams): Omit<AskedSave, 'sentence'> | null => {
  const isOnlyAsking = sentence.endsWith('?') && !isPolite({ words: wordsOf({ text: sentence }) });
  if (isOnlyAsking || QUOTED.test(sentence) || SAID.test(sentence)) {
    return null;
  }
  const clauses = clausesOf({ text: markedTextOf({ text: sentence }) });
  const [opening] = clauses;
  if (opening === undefined) {
    return null;
  }
  const isRequest =
    OPENING_VERBS.has(opening[0] ?? '') || kindOfClause({ words: opening }) !== null;
  const saves = clauses.filter(
    (words) => kindOfClause({ words }) !== null && pointsAtPage({ words, canBeIt }),
  );
  const kinds = saves.flatMap((words) => kindOfClause({ words }) ?? []);
  const kind = kinds.filter((found) => found !== 'save').at(-1) ?? kinds[0];
  if (!isRequest || kind === undefined) {
    return null;
  }
  return { kind, hasFiles: saves.some((words) => isGivingFiles({ words })) };
};

const isBelowAnotherVoice = ({ text, sentence }: BeforeParams): boolean =>
  text
    .slice(0, text.indexOf(sentence))
    .split('\n')
    .some((line) => line.trimEnd().endsWith(':'));

export const askedSaveOf = ({ quote, text }: Params): AskedSave | null => {
  const quoted = wordsOf({ text: quote }).join(' ');
  if (quoted === '') {
    return null;
  }
  const sentence = sentencesOf({ text }).find(
    (candidate) => wordsOf({ text: candidate }).join(' ') === quoted,
  );
  const plain = markedTextOf({ text });
  if (sentence === undefined || isWaiting({ text: plain })) {
    return null;
  }
  if (isBelowAnotherVoice({ text, sentence })) {
    return null;
  }
  const canBeIt = !wordsOf({ text: plain }).some(
    (word) => word === NAMED_FILE || elsewhere.has(word),
  );
  const asked = requestIn({ sentence, canBeIt });
  return asked === null ? null : { sentence, ...asked };
};
