import { Button, Input } from '@goodboy/ui';
import type { MailDockState } from '../../../hooks/useMailDock/mailDockTypes';
import { MailDockFinding } from './MailDockFinding';
import { MailDockFrame } from './MailDockFrame';

type Props = {
  readonly state: MailDockState;
};

export const MailDockCheck = ({ state: dock }: Props) => {
  const { checked } = dock;
  if (checked !== null && checked.status !== 'failed') {
    return <MailDockFinding state={dock} checked={checked} />;
  }
  const isSuggested = dock.reader !== null && dock.question === '';
  return (
    <MailDockFrame error={dock.error}>
      <label className="flex min-w-0 flex-col gap-1">
        <span className="text-meta text-muted-foreground">Check this before you answer</span>
        <Input
          size="md"
          value={dock.question}
          placeholder={
            dock.busy === 'question' ? 'Writing a question' : 'What should the agent check?'
          }
          onChange={(event) => dock.setQuestion(event.target.value)}
        />
      </label>
      <div className="flex min-w-0 items-center justify-end gap-tight">
        <span className="min-w-0 flex-1 truncate text-meta text-faint-foreground">
          {checked === null ? 'Investigator, read only' : "The last check didn't finish"}
        </span>
        {isSuggested ? (
          <Button
            variant="ghost"
            isBusy={dock.busy === 'question'}
            busyLabel="Writing"
            onClick={() => void dock.suggestQuestion()}
          >
            Suggest a question
          </Button>
        ) : null}
        {dock.reader === null ? null : (
          <Button
            variant="secondary"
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
          disabled={dock.question.trim() === ''}
          onClick={() => void dock.check()}
        >
          Check
        </Button>
      </div>
    </MailDockFrame>
  );
};
