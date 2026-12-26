import { Button, FoldLine, Notice } from '@goodboy/ui';
import { NAMES } from '../../../shared/utils/names';
import { DecisionMark, type DecisionMarkKind } from '../../decisions/decisionSurfaces';
import type { PublishLine } from './publishLineOf';
import type { PublishRow } from './publishRowsOf';

type Props = {
  readonly row: PublishRow;
  readonly look?: 'page' | 'row';
  readonly isBusy: boolean;
  readonly onRetry: () => void;
  readonly onPutBack: () => void;
  readonly onPushNow: () => void;
};

const RESULT_MARK: Readonly<Partial<Record<PublishLine['state'], DecisionMarkKind>>> = {
  pushing: 'reading',
  declined: 'declined',
};

export const PublishResultLine = ({
  row,
  look = 'row',
  isBusy,
  onRetry,
  onPutBack,
  onPushNow,
}: Props) => {
  const { line } = row;
  const { failure } = line;
  if (failure !== null) {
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
  const kind = RESULT_MARK[line.state] ?? 'done';
  const isDeclinedPush = line.state === 'declined' && !row.isForce;
  return (
    <FoldLine
      look={look}
      glyph={
        <span data-publish-mark={kind} className="inline-flex">
          <DecisionMark kind={kind} />
        </span>
      }
      actions={
        isDeclinedPush ? (
          <Button
            variant="quiet"
            size="xs"
            isFlush
            isBusy={isBusy}
            busyLabel="Pushing"
            onClick={onPushNow}
          >
            Push now
          </Button>
        ) : line.canPutBack ? (
          <Button
            variant="quiet"
            size="xs"
            isFlush
            isBusy={isBusy}
            busyLabel="Undoing"
            onClick={onPutBack}
          >
            Undo force push
          </Button>
        ) : null
      }
    >
      <span role="status" className="text-foreground">
        {line.text}
      </span>
    </FoldLine>
  );
};
