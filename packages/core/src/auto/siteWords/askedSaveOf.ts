import { isHeldBack } from './isHeldBack';
import { sentencesOf } from './sentencesOf';
import { wordsOf } from './wordsOf';

export type AskedSaveKind = 'save' | 'send';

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

const SAVE_WORDS: ReadonlySet<string> = new Set(
  [
    'add put write save update edit change attach insert fill set',
    'mettere metti mettilo mettila mettili mettile metta',
    'pon ponlo ponla poner anade anadir',
    'mets mettez mettre ecris ecrivez ecrire joins joindre',
    'fuge setze hange coloque coloca colocar ponha',
  ].flatMap((line) => line.split(' ')),
);

const SAVE_STEMS = [
  'aggiung',
  'scriv',
  'salv',
  'aggiorn',
  'modific',
  'alleg',
  'inser',
  'compil',
  'agreg',
  'escrib',
  'guard',
  'actualiz',
  'adjunt',
  'ajout',
  'enregistr',
  'sauvegard',
  'hinzufug',
  'schreib',
  'speicher',
  'aktualisier',
  'bearbeit',
  'adicion',
  'acrescent',
  'escrev',
  'atualiz',
  'anex',
] as const;

const SEND_WORDS: ReadonlySet<string> = new Set(
  [
    'send reply publish post comment respond',
    'invia inviare invialo inviala inviagli manda mandare mandalo mandala rispondi rispondere',
    'pubblica pubblicare pubblicalo pubblicala commenta commentare',
    'envia enviar envialo enviala enviale responde responder publicar publicalo',
    'envoie envoyez envoyer reponds repondez repondre publie publiez publier commente commenter',
    'sende senden schick schicke antworte antworten veroffentliche veroffentlichen kommentiere',
    'envie responda publique',
  ].flatMap((line) => line.split(' ')),
);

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

const askedKindOf = ({ words }: WordsParams): AskedSaveKind | null => {
  if (words.some((word) => SEND_WORDS.has(word))) {
    return 'send';
  }
  const isSave = words.some(
    (word) => SAVE_WORDS.has(word) || SAVE_STEMS.some((stem) => word.startsWith(stem)),
  );
  return isSave ? 'save' : null;
};

const isAsking = ({ sentence }: SentenceParams): boolean => {
  if (!sentence.endsWith('?')) {
    return true;
  }
  const words = wordsOf({ text: sentence });
  return POLITE_STARTS.some((start) => start.every((word, index) => words[index] === word));
};

export const askedSaveOf = ({ quote, text }: Params): AskedSave | null => {
  const quoted = wordsOf({ text: quote }).join(' ');
  if (quoted === '') {
    return null;
  }
  const sentence = sentencesOf({ text }).find(
    (candidate) => wordsOf({ text: candidate }).join(' ') === quoted,
  );
  if (sentence === undefined || !isAsking({ sentence })) {
    return null;
  }
  const words = wordsOf({ text: sentence });
  const kind = isHeldBack({ words }) ? null : askedKindOf({ words });
  return kind === null ? null : { sentence, kind };
};
