import { repeatWordsOf } from './repeatWordsOf';

type Params = {
  readonly value: string;
};

export const repeatInSentenceOf = ({ value }: Params): string => {
  const words = repeatWordsOf({ value });
  return `${words.charAt(0).toLowerCase()}${words.slice(1)}`;
};
