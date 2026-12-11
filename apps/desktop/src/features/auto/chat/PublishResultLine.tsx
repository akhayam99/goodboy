import { Button, Notice, StatusDot } from '@goodboy/ui';
import { NAMES } from '../../../shared/utils/names';
import { AgentsCardMarkCell } from './AgentsCardMarkCell';
import type { PublishRow } from './publishRowsOf';
import { pushFailureReasonOf } from './pushFailureReasonOf';

type Props = {
  readonly row: PublishRow;
  readonly isBusy: boolean;
  readonly onRetry: () => void;
  readonly onPutBack: () => void;
  readonly onPushNow: () => void;
};

export const PublishResultLine = ({ row, isBusy, onRetry, onPutBack, onPushNow }: Props) => {
  const { line } = row;
  if (line.state === 'failed') {
    const failure = pushFailureReasonOf({ text: line.text });
    return (
      <Notice
        tone="danger"
        placement="inline"
        role="alert"
        title={`Couldn't ${row.isForce ? 'force push' : 'push'} ${row.branch}`}
        body={failure.reason}
        detail={failure.detail}
        actions={
          line.canRetry ? (
            <Button
              size="sm"
              variant="secondary"
              isBusy={isBusy}
              busyLabel="Pushing"
              onClick={onRetry}
            >
              {NAMES.retryPush}
            </Button>
          ) : null
        }
      />
    );
  }
  const isPushing = line.state === 'pushing';
  return (
    <div className="flex min-w-0 items-center gap-3 text-meta text-foreground">
      <p role="status" className="flex min-w-0 flex-1 items-center gap-2">
        <AgentsCardMarkCell dataAttributes={{ 'data-publish-mark': '' }}>
          <StatusDot tone={line.tone} size="sm" pulsing={isPushing} />
        </AgentsCardMarkCell>
        <span className="min-w-0 truncate">{line.text}</span>
      </p>
      {line.state === 'declined' && !row.isForce ? (
        <Button
          size="sm"
          variant="secondary"
          isBusy={isBusy}
          busyLabel="Pushing"
          onClick={onPushNow}
        >
          Push now
        </Button>
      ) : null}
      {line.canPutBack ? (
        <Button variant="ghost" size="sm" isBusy={isBusy} busyLabel="Undoing" onClick={onPutBack}>
          Undo force push
        </Button>
      ) : null}
    </div>
  );
};
