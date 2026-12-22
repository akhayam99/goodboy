import { foldOf } from '../fastLane/foldOf';

type Params = {
  readonly text: string;
};

const MONEY_WORDS: ReadonlySet<string> = new Set([
  'dollar',
  'dollars',
  'dollaro',
  'dollari',
  'dolar',
  'dolares',
  'usd',
  'bucks',
]);

export const withoutMoneyWords = ({ text }: Params): string =>
  text
    .replaceAll('$', ' ')
    .split(' ')
    .filter((word) => word !== '' && !MONEY_WORDS.has(foldOf({ text: word })))
    .join(' ');
