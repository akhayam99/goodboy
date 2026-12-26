import { invokeCommand } from '../../shared/lib/invokeCommand';
import type { PersonWrite } from './personWrite';

type Params = {
  readonly worktreePath: string;
  readonly candidateId: string;
};

export type UndoCandidateOutcome = {
  readonly kind:
    'undone' | 'changedSince' | 'committedSince' | 'buried' | 'online' | 'otherBranch' | 'notKept';
};

export const undoCandidate = ({
  worktreePath,
  candidateId,
}: Params): Promise<PersonWrite<UndoCandidateOutcome>> =>
  invokeCommand<PersonWrite<UndoCandidateOutcome>>('worktree_undo_candidate', {
    worktreePath,
    candidateId,
  });
