import { meetingTokensOf } from '@goodboy/db/meetings';
import type { TeamWords } from '../view/teamWordsTypes';
import { tokensSaidOf } from './tokensSaidOf';

type Params = {
  readonly query: string;
  readonly words: TeamWords;
  readonly userId: string;
};

export const isOwnNameAsked = ({ query, words, userId }: Params): boolean => {
  const tokens = meetingTokensOf({ text: query });
  if (tokens.length === 0) {
    return false;
  }
  const namesakes = [...words.people].filter(
    ([, { name }]) => tokensSaidOf({ text: name, tokens }).length === tokens.length,
  );
  return namesakes.length === 1 && namesakes[0]?.[0] === userId;
};
