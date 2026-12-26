import { Button } from '@goodboy/ui';
import type { MailDockState } from '../../../hooks/useMailDock/mailDockTypes';
import type { MailCheck } from '../../../work/mailWorkTypes';
import { MailDockFrame } from './MailDockFrame';

type Props = {
  readonly state: MailDockState;
  readonly checked: MailCheck;
};

export const MailDockFinding = ({ state: dock, checked }: Props) => {
  const isRunning = checked.status === 'running';
  return (
    <MailDockFrame error={dock.error}>
      <span className="text-meta text-muted-foreground">
        {isRunning ? 'Investigator, read only' : 'The Investigator read your code'}
      </span>
      <p className="min-w-0 break-words text-ui text-foreground">
        {checked.finding ?? 'The check is running'}
      </p>
      <div className="flex min-w-0 items-center justify-end gap-tight">
        <Button variant="secondary" onClick={dock.openCheck}>
          Open session
        </Button>
        {isRunning || dock.reader === null ? null : (
          <Button
            isBusy={dock.busy === 'draft'}
            busyLabel="Writing"
            onClick={() => void dock.writeDraft()}
          >
            Draft a reply
          </Button>
        )}
      </div>
    </MailDockFrame>
  );
};
