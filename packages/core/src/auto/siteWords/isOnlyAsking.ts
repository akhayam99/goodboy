import { FILLERS, politeStartOf } from './politeStarts';
import { wordsOf } from './wordsOf';

type Params = {
  readonly text: string;
};

export const isOnlyAsking = ({ text }: Params): boolean => {
  const words = wordsOf({ text });
  const start = words.findIndex((word) => word === 'please' || !FILLERS.has(word));
  return text.endsWith('?') && politeStartOf({ words: words.slice(Math.max(start, 0)) }) === 0;
};
