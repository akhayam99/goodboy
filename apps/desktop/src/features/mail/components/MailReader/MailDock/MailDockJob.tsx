import { Button } from '@goodboy/ui';
import { actionIntentOf } from '../../../../actions/actionIntentOf';
import type { MailDockState } from '../../../hooks/useMailDock';
import type { DockJob } from './dockJobOf';
import { MailDockFrame } from './MailDockFrame';

type Props = {
  readonly job: DockJob;
  readonly state: MailDockState;
};

export const MailDockJob = ({ job, state: dock }: Props) => {
  const isJobOffered = !job.isReaderNeeded || dock.reader !== null;
  return (
    <MailDockFrame error={dock.error}>
      <div className="flex min-w-0 items-center justify-end gap-tight">
        <span className="min-w-0 flex-1 truncate text-ui text-muted-foreground">{job.line}</span>
        {job.isSessionOffered ? (
          <Button
            variant="secondary"
            isBusy={dock.busy === 'session'}
            busyLabel="Starting"
            onClick={() => void dock.startSession()}
          >
            Start a session
          </Button>
        ) : null}
        {isJobOffered ? (
          <Button
            intent={actionIntentOf({ verb: job.verb })}
            isBusy={dock.busy === 'job' || dock.busy === 'draft'}
            busyLabel="Working"
            onClick={() => void dock.runJob()}
          >
            {job.verb}
          </Button>
        ) : null}
      </div>
    </MailDockFrame>
  );
};
