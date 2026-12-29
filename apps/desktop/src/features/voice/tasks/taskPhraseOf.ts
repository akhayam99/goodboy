import { wordsOf } from '../../commands/resolve/wordsOf';
import { TASK_NOISE_WORDS } from './taskNoiseWords';
import { taskStemOf } from './taskStemOf';
import type { TaskPhrase } from './types';

type Params = {
  readonly text: string;
};

const MAX_WORDS = 6;

export const taskPhraseOf = ({ text }: Params): TaskPhrase | null => {
  const said = wordsOf({ text })
    .filter((word) => !TASK_NOISE_WORDS.has(word))
    .slice(0, MAX_WORDS);
  const last = said.at(-1);
  if (last === undefined) {
    return null;
  }
  return {
    said,
    stems: said.map((word) => taskStemOf({ word })),
    joined: [...said.slice(0, -1), taskStemOf({ word: last })].join(''),
  };
};
