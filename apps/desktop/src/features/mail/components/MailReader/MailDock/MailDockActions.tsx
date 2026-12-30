import { Button } from '@goodboy/ui';
import { actionIntentOf } from '../../../../actions/actionIntentOf';
import type { MailDockState } from '../../../hooks/useMailDock/mailDockTypes';
import type { DockJob } from './dockJobOf';

type Props = {
  readonly job: DockJob | null;
  readonly canReply: boolean;
  readonly onTask: (() => void) | null;
  readonly state: MailDockState;
};

export const MailDockActions = ({ job, canReply, onTask, state: dock }: Props) => {
  const isWriting = dock.busy === 'draft';
  const hasAnswer = dock.turns.some(({ status }) => status === 'done');
  const shownJob = job === null || (job.isReaderNeeded && dock.reader === null) ? null : job;
  const isReplyShown = shownJob?.isReaderNeeded !== true && (isWriting || (canReply && hasAnswer));
  const isSessionShown = job?.isSessionOffered === true;
  if (shownJob === null && !isReplyShown && !isSessionShown && onTask === null) {
    return null;
  }
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-end gap-tight">
      <span className="min-w-0 flex-1 truncate text-ui text-muted-foreground">
        {shownJob?.line}
      </span>
      {onTask === null ? null : (
        <Button variant="secondary" onClick={onTask}>
          Create a task
        </Button>
      )}
      {isSessionShown ? (
        <Button variant="secondary" onClick={dock.openSessionForm}>
          Start a session
        </Button>
      ) : null}
      {isReplyShown ? (
        <Button
          variant="secondary"
          isBusy={isWriting}
          busyLabel="Writing"
          onClick={() => void dock.writeDraft()}
        >
          Draft a reply
        </Button>
      ) : null}
      {shownJob === null ? null : (
        <Button
          intent={actionIntentOf({ verb: shownJob.verb })}
          isBusy={dock.busy === 'job' || (isWriting && shownJob.isReaderNeeded)}
          busyLabel="Working"
          onClick={() => void dock.runJob()}
        >
          {shownJob.verb}
        </Button>
      )}
    </div>
  );
};
