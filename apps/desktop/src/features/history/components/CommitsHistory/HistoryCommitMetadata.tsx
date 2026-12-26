import { Cloud } from '@goodboy/ui/icons';
import { cn, ICON_SIZE, tintClasses, Tooltip } from '@goodboy/ui';
import type { BranchCommit } from '@goodboy/types';
import { NAMES } from '../../../../shared/utils/names';
import type { HistoryRowView } from './historyRowLine';

type Props = {
  readonly commit: BranchCommit;
  readonly configuredAuthor: string | null;
  readonly age: string;
  readonly shaClassName: string;
  readonly isRemoved: boolean;
  readonly isNew: boolean;
  readonly canShowUnpushed: boolean;
  readonly view: HistoryRowView;
  readonly remote: 'current' | 'old' | null;
};

export const HistoryCommitMetadata = ({
  commit,
  configuredAuthor,
  age,
  shaClassName,
  isRemoved,
  isNew,
  canShowUnpushed,
  view,
  remote,
}: Props) => (
  <span
    className={cn(
      'flex shrink-0 items-center gap-tight whitespace-nowrap text-meta text-faint-foreground',
      isRemoved && 'opacity-70',
    )}
  >
    {commit.author === configuredAuthor ? (
      <span aria-hidden className="size-5 shrink-0" />
    ) : (
      <Tooltip content={commit.author}>
        <span
          role="img"
          aria-label={commit.author}
          className="flex size-5 shrink-0 items-center justify-center rounded-full bg-elevated text-chip text-muted-foreground"
        >
          {commit.author
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part[0])
            .join('')}
        </span>
      </Tooltip>
    )}
    <span
      className={cn(
        'w-14 shrink-0 tabular-nums',
        shaClassName,
        isNew ? 'text-primary' : 'text-muted-foreground',
      )}
    >
      {commit.shortSha}
    </span>
    <span className="w-14 shrink-0 tabular-nums">{age}</span>
    <span className="flex min-w-20 shrink-0 items-center gap-1">
      {remote === null ? null : (
        <span
          className={cn(
            'inline-flex items-center gap-1',
            remote === 'old' && tintClasses('warning').text,
          )}
        >
          <Cloud size={ICON_SIZE.row} aria-hidden />
          {remote === 'old' ? `${NAMES.onOrigin}: old version` : NAMES.onOrigin}
        </span>
      )}
      {remote === null && !commit.pushed && canShowUnpushed && view !== 'done' ? (
        <span>Not pushed</span>
      ) : null}
    </span>
  </span>
);
