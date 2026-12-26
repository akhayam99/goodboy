import type { BranchRow } from '../../central/board/branchRowOf';
import type { BranchRunWord } from './branchRunWordOf';

type Params = {
  readonly words: BranchRow;
  readonly runWord: BranchRunWord | null;
};

export const withRunWord = ({ words, runWord }: Params): BranchRow => {
  if (runWord === null || words.rung === 'settled') {
    return words;
  }
  const { word, tone, reason } = runWord;
  return {
    ...words,
    word: { word, tone },
    behind: null,
    hoverFacts: reason === null ? words.hoverFacts : [reason, ...words.hoverFacts],
  };
};
