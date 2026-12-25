import { Button, Input } from '@goodboy/ui';
import type { MailDockState } from '../../../hooks/useMailDock';
import { MailDockFrame } from './MailDockFrame';

type Props = {
  readonly state: MailDockState;
};

export const MailDockCheck = ({ state: dock }: Props) => (
  <MailDockFrame error={dock.error}>
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-meta text-muted-foreground">Check this before you answer</span>
      <Input
        size="md"
        value={dock.question}
        placeholder="What should the agent check?"
        onChange={(event) => dock.setQuestion(event.target.value)}
      />
    </label>
    <div className="flex min-w-0 items-center justify-end gap-tight">
      <span className="min-w-0 flex-1 truncate text-meta text-faint-foreground">
        {dock.isChecking ? 'The check is running' : 'Investigator, read only'}
      </span>
      {dock.reader === null ? null : (
        <Button
          variant="quiet"
          isBusy={dock.busy === 'draft'}
          busyLabel="Writing"
          onClick={() => void dock.writeDraft()}
        >
          Reply now
        </Button>
      )}
      <Button
        isBusy={dock.busy === 'check'}
        busyLabel="Checking"
        disabled={dock.question.trim() === '' || dock.isChecking}
        onClick={() => void dock.check()}
      >
        Check
      </Button>
    </div>
  </MailDockFrame>
);
