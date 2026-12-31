import { wordSetOf } from './wordSetOf';

type Params = {
  readonly words: ReadonlyArray<string>;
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

export const FILLERS = wordSetOf({
  lines: [
    'please now then also and so ok hey hi hello thanks per favore ora poi e quindi ciao grazie',
    'ahora luego y hola gracias puis et maintenant bonjour merci bitte jetzt dann und hallo danke',
    'agora depois obrigado obrigada',
  ],
});

export const politeStartOf = ({ words }: Params): number =>
  POLITE_STARTS.find((start) => start.every((word, index) => words[index] === word))?.length ?? 0;
