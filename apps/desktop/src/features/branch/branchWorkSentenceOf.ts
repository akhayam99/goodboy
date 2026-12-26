import { countNoun } from '../../shared/utils/countNoun';
import type { FixRun } from '../resolve/fixRun';
import type { BranchCheckWork } from './hooks/useBranchCheckStep';

type Params = {
  readonly run: Pick<FixRun, 'isLive' | 'tally'> | null;
  readonly checkWork: Pick<BranchCheckWork, 'chain'>;
};

export const branchWorkSentenceOf = ({ run, checkWork }: Params): string | null => {
  if (run !== null && run.isLive) {
    return `An agent fixes ${countNoun({ count: run.tally.working, one: 'comment' })}`;
  }
  if (checkWork.chain === 'analyzing') {
    return 'An agent looks for what broke the check';
  }
  return checkWork.chain === 'fixing' ? 'An agent fixes the failed check' : null;
};
