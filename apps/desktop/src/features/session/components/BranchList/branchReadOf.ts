import type { FactRead } from '../../../../shared/lib/factRead';
import type { BranchEntry } from '../../central/branches/branchStoryOf';

type Params = {
  readonly entry: BranchEntry;
};

export const branchReadOf = ({ entry }: Params): FactRead => {
  const { fact, story } = entry;
  if (story.word !== '') {
    return 'read';
  }
  if (fact.isReadFailed === true) {
    return 'failed';
  }
  return fact.isUnread === true ? 'reading' : 'read';
};
