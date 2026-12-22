import type { ReactNode } from 'react';
import { X } from '@goodboy/ui/icons';
import { Button, cn, IconButton, Notice } from '@goodboy/ui';
import type { ActionRun } from '../../store/slices/action-runs/types';
import { NAMES } from '../utils/names';

type Props = {
  readonly run: Pick<ActionRun, 'phase' | 'message'> | null;
  readonly failureTitle: string;
  readonly onRetry: () => void;
  readonly onDismiss: () => void;
  readonly doneActions?: ReactNode;
  readonly failureActions?: ReactNode;
  readonly failureHint?: ReactNode;
  readonly failureDetail?: ReactNode;
  readonly canRetry?: boolean;
  readonly isReservingDone?: boolean;
  readonly pendingWord?: string | null;
  readonly pendingSeconds?: number | null;
};

const RESERVED_TEXT = '\u00a0';

export const ActionRunLine = ({
  run,
  failureTitle,
  onRetry,
  onDismiss,
  doneActions = null,
  failureActions = null,
  failureHint = null,
  failureDetail = null,
  canRetry = true,
  isReservingDone = false,
  pendingWord = null,
  pendingSeconds = null,
}: Props) => {
  if (run?.phase === 'pending' && pendingWord !== null) {
    return (
      <div className="flex w-full min-w-0 flex-col items-end gap-1 self-stretch text-meta">
        <p role="status" className="min-w-0 truncate text-right text-muted-foreground">
          {pendingWord}
          {pendingSeconds === null ? null : <span aria-hidden>{` ${pendingSeconds}s`}</span>}
        </p>
      </div>
    );
  }
  const isReserved = isReservingDone && run?.phase === 'pending';
  if (run === null || (!isReserved && (run.phase === 'pending' || run.message === null))) {
    return null;
  }
  return (
    <div className="flex w-full min-w-0 flex-col items-end gap-1 self-stretch text-meta">
      {run.phase === 'done' || isReserved ? (
        <div
          role={isReserved ? undefined : 'status'}
          aria-hidden={isReserved ? true : undefined}
          data-slot={isReserved ? 'action-run-reserve' : undefined}
          className={cn('flex min-w-0 items-center gap-1', isReserved && 'invisible')}
        >
          <p className="min-w-0 text-right text-foreground">
            {isReserved ? RESERVED_TEXT : run.message}
          </p>
          {isReserved ? null : doneActions}
          <IconButton
            icon={X}
            label={NAMES.dismissNotice}
            size="xs"
            variant="ghost"
            onClick={onDismiss}
          />
        </div>
      ) : (
        <div className="flex w-full min-w-0 flex-col gap-2 self-stretch text-left">
          <Notice
            tone="danger"
            placement="inline"
            role="alert"
            title={failureTitle}
            body={failureDetail ?? run.message}
            actions={
              <>
                {failureActions}
                {canRetry && (
                  <Button size="sm" variant="secondary" onClick={onRetry}>
                    Retry
                  </Button>
                )}
              </>
            }
          />
          {failureHint}
        </div>
      )}
    </div>
  );
};
