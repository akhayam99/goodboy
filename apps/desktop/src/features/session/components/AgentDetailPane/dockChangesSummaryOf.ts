import { countNoun } from '../../../../shared/utils/countNoun';
import type { DockBranch } from './dockBranchesOf';
import type { DockChangeKind } from './dockChangesOf';

type Params = {
  readonly branches: ReadonlyArray<DockBranch>;
};

type TotalParams = Params & {
  readonly kind: DockChangeKind;
};

const totalOf = ({ branches, kind }: TotalParams): number =>
  branches.reduce((sum, branch) => (branch.kind === kind ? sum + branch.count : sum), 0);

export const dockChangesSummaryOf = ({ branches }: Params): string => {
  const conflicts = totalOf({ branches, kind: 'conflicts' });
  const files = totalOf({ branches, kind: 'files' });
  const commits = totalOf({ branches, kind: 'commits' });
  const parts = [
    ...(conflicts > 0 ? [countNoun({ count: conflicts, one: 'conflict' })] : []),
    ...(files > 0 ? [`${countNoun({ count: files, one: 'file' })} changed`] : []),
    ...(commits > 0 ? [`${countNoun({ count: commits, one: 'commit' })} to push`] : []),
  ];
  return `${parts.join(', ')} in ${countNoun({ count: branches.length, one: 'project' })}`;
};
