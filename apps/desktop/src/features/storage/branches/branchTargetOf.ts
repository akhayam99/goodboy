import { sessionPlace } from '../../../store/slices/navigation/place';
import type { AppStore } from '../../../store/store';
import type { BranchActionTarget } from '../../actions/types';
import { deletedNotice, verdictCopy } from './branchCopy';
import { unmergedCommits } from './classifyBranch';
import { listedProjectBranches } from './listedProjectBranches';

type Params = {
  readonly state: AppStore;
  readonly key: string;
  readonly now: number;
};

export const branchTargetOf = ({ state, key, now }: Params): BranchActionTarget | null => {
  const listed = listedProjectBranches({ state, now }).find((candidate) => candidate.key === key);
  if (listed === undefined) {
    return null;
  }
  const { project, entry } = listed;
  const owner = entry.owner;
  return {
    kind: 'branch',
    facts: {
      name: entry.branch.name,
      isSafe: verdictCopy({ branch: entry.branch, base: project.baseBranch ?? 'main' }).isSafe,
      unmergedCommits: unmergedCommits(entry),
      isBusy: false,
      onOpenSession:
        owner.kind === 'session'
          ? () => state.navigate({ to: sessionPlace({ sessionId: owner.sessionId }) })
          : null,
      onDelete: async () => {
        const outcome = await state.deleteBranches({
          targets: [
            {
              projectId: project.id,
              branch: entry.branch.name,
              sha: entry.branch.sha,
              sessionId: owner.kind === 'session' ? owner.sessionId : null,
              alsoOrigin: false,
            },
          ],
        });
        if (outcome.kept.length > 0) {
          throw new Error(outcome.kept.join(' '));
        }
        state.undoable({
          message: deletedNotice(outcome.deleted.length),
          undo: () =>
            state.restoreDeletedBranches({ ids: outcome.deleted.map((deleted) => deleted.id) }),
        });
      },
    },
  };
};
