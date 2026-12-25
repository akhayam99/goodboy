import type { SessionId } from '@goodboy/types';
import { Button, cn, tintClasses } from '@goodboy/ui';
import { branchPlace, useAppStore } from '../../../../../store';
import type { DockBranch } from '../dockBranchesOf';

type Props = {
  readonly sessionId: SessionId;
  readonly branch: DockBranch;
};

export const AgentDockBranch = ({ sessionId, branch }: Props) => {
  const navigate = useAppStore((state) => state.navigate);
  const open = () =>
    navigate({ to: branchPlace({ sessionId, mountPath: branch.worktreePath, tab: 'files' }) });
  const hasConflicts = branch.kind === 'conflicts';
  const tint = tintClasses(hasConflicts ? 'warning' : 'success');
  return (
    <Button
      data-dock-line="changes"
      data-has-conflicts={hasConflicts ? '' : undefined}
      variant="quiet"
      size="sm"
      className="min-h-7 min-w-0 justify-start gap-2 text-ui"
      aria-label={`${branch.branch}, ${branch.sentence}`}
      onClick={open}
    >
      <span
        aria-hidden="true"
        className={cn('inline-block size-1.5 shrink-0 rounded-full', tint.dot)}
      />
      <span className="min-w-0 truncate text-foreground">{branch.branch}</span>
      <span className={cn('shrink-0', hasConflicts ? tint.text : 'text-muted-foreground')}>
        {branch.sentence}
      </span>
    </Button>
  );
};
