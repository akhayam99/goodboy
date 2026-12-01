import type { SessionId } from '@goodboy/types';
import { Button, cn, tintClasses, type Tone } from '@goodboy/ui';
import { branchPlace, useAppStore } from '../../../../../store';
import { actionButtonLookOf } from '../../../../actions/actionButtonLookOf';
import type { DockBranch } from '../dockBranchesOf';

type Props = {
  readonly sessionId: SessionId;
  readonly branch: DockBranch;
  readonly tone: Tone;
  readonly isFilled: boolean;
};

const BLOCKED_VERB = 'resolve conflicts';

export const AgentDockBranch = ({ sessionId, branch, tone, isFilled }: Props) => {
  const navigate = useAppStore((state) => state.navigate);
  const open = () =>
    navigate({ to: branchPlace({ sessionId, mountPath: branch.worktreePath, tab: 'files' }) });
  return (
    <div
      data-dock-row=""
      data-dock-line="changes"
      className="flex min-h-7 min-w-0 items-center gap-2 text-ui"
    >
      <Button
        variant="quiet"
        size="sm"
        className="min-w-0 grow justify-start"
        aria-label={`${branch.branch}, ${branch.sentence}`}
        onClick={open}
      >
        <span
          aria-hidden="true"
          className={cn('inline-block size-1.5 shrink-0 rounded-full', tintClasses(tone).dot)}
        />
        <span className="min-w-0 truncate text-foreground">{branch.branch}</span>
        <span className="shrink-0 text-muted-foreground">{branch.sentence}</span>
      </Button>
      {branch.isBlocked ? (
        <Button
          {...actionButtonLookOf({
            verb: BLOCKED_VERB,
            variant: isFilled ? 'primary' : 'secondary',
          })}
          size="sm"
          onClick={open}
        >
          Resolve conflicts
        </Button>
      ) : null}
    </div>
  );
};
