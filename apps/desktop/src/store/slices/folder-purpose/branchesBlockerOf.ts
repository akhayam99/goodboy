import type { WorkspaceGitStatus } from '@goodboy/types';
import { pluralize } from '../../../shared/utils/pluralize';
import { changedCount } from '../../../shared/lib/gitStatus';

type Params = Readonly<{
  name: string;
  status: WorkspaceGitStatus;
  isOnline: boolean;
}>;

export const branchesBlockerOf = ({ name, status, isOnline }: Params): string | null => {
  if (status.state !== 'ready') {
    return `Git in ${name} can't be read. Check the folder, then retry.`;
  }
  const changed = changedCount({ workingTree: status.workingTree });
  if (changed === null) {
    return `Git in ${name} can't be read. Check the folder, then retry.`;
  }
  if (changed > 0) {
    return `${pluralize(changed, 'file')} ${changed === 1 ? 'is' : 'are'} not committed.`;
  }
  if (!isOnline) {
    return null;
  }
  if (status.upstreamDistance.kind === 'unknown') {
    return `${status.branch ?? 'This commit'} is only on this computer.`;
  }
  const { ahead } = status.upstreamDistance;
  return ahead === 0
    ? null
    : `${pluralize(ahead, 'commit')} ${ahead === 1 ? 'is' : 'are'} only on this computer.`;
};
