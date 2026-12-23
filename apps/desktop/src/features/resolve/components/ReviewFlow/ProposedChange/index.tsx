import { Button, Skeleton } from '@goodboy/ui';
import type { FileDiff } from '@goodboy/types';
import { FileChangeCard } from '../../../../diff/FileChangeCard';
import { changedLineCount, OPEN_CHANGE_LINE_LIMIT } from '../../../changedLineCount';
import { REVIEW_FLOW_LABEL } from '../../../reviewFlowCopy';

type Props = {
  readonly files: ReadonlyArray<FileDiff>;
  readonly isLoading: boolean;
  readonly isUnreadable?: boolean;
  readonly onRetry?: (() => void) | undefined;
  readonly isOffTarget?: boolean;
  readonly isFolded?: boolean;
};

export const ProposedChange = ({
  files,
  isLoading,
  isUnreadable = false,
  onRetry,
  isOffTarget = false,
  isFolded = false,
}: Props) => {
  const isClosed = isFolded || changedLineCount({ files }) > OPEN_CHANGE_LINE_LIMIT;
  return (
    <div
      role="group"
      aria-label={REVIEW_FLOW_LABEL.proposedChange}
      className="flex min-w-0 flex-col gap-2"
    >
      {isLoading && <Skeleton className="h-16 w-full rounded-md" />}
      {isUnreadable && (
        <p className="flex min-w-0 flex-wrap items-center gap-tight text-meta text-muted-foreground">
          {REVIEW_FLOW_LABEL.changeUnreadable}
          {onRetry !== undefined && (
            <Button variant="quiet" size="xs" onClick={onRetry}>
              {REVIEW_FLOW_LABEL.retryChange}
            </Button>
          )}
        </p>
      )}
      {!isLoading && !isUnreadable && isOffTarget && (
        <p className="text-meta text-muted-foreground">{REVIEW_FLOW_LABEL.offTarget}</p>
      )}
      {!isLoading && !isUnreadable && files.length === 0 && (
        <p className="text-meta text-muted-foreground">{REVIEW_FLOW_LABEL.noChangeCaptured}</p>
      )}
      {files.map((file) => (
        <FileChangeCard
          key={`${file.path}:${isClosed ? 'closed' : 'open'}`}
          file={file}
          isInitiallyCollapsed={isClosed}
        />
      ))}
    </div>
  );
};
