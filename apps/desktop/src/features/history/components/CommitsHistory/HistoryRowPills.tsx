import { GitPullRequest } from '@goodboy/ui/icons';
import { cn, ICON_SIZE } from '@goodboy/ui';

export type HistoryRowPillState = {
  readonly isHead: boolean;
  readonly remote: 'current' | 'old' | null;
  readonly prNumber: number | null;
};

type Props = Omit<HistoryRowPillState, 'remote'>;

const PILL = 'inline-flex h-5 shrink-0 items-center gap-1 text-chip whitespace-nowrap';

export const HistoryRowPills = ({ isHead, prNumber }: Props) => {
  if (!isHead && prNumber === null) {
    return null;
  }
  return (
    <span className="flex shrink-0 items-center gap-tight">
      {isHead ? <span className={cn(PILL, 'text-foreground')}>You are here</span> : null}
      {prNumber === null ? null : (
        <span className={cn(PILL, 'text-muted-foreground')}>
          <GitPullRequest size={ICON_SIZE.row} aria-hidden />
          PR #{prNumber}
        </span>
      )}
    </span>
  );
};
