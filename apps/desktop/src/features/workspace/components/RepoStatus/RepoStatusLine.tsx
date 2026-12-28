import type { RepoStatus } from '../../hooks/useRepoStatus';
import { RepoCheckButton } from './RepoCheckButton';
import { RepoPullButton } from './RepoPullButton';
import { repoCheckLineOf } from './repoCheckLineOf';

type Props = {
  readonly status: RepoStatus;
};

export const RepoStatusLine = ({ status }: Props) => {
  const { behind, isChecking, checkedAt } = status;
  if (status.rows.size === 0) {
    return null;
  }
  return (
    <div
      role="group"
      aria-label="Updates from origin"
      data-repo-status=""
      className="flex min-h-7 min-w-0 items-center gap-tight"
    >
      {behind.behindCount === 0 ? null : (
        <span className="shrink-0 text-ui text-foreground">{behind.name}</span>
      )}
      <span className="min-w-0 flex-1 truncate text-meta text-muted-foreground">
        {repoCheckLineOf({ isChecking, checkedAt })}
      </span>
      <RepoPullButton status={status} isNamingOnlyOne />
      <RepoCheckButton status={status} />
    </div>
  );
};
