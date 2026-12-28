import { Button, FieldError } from '@goodboy/ui';
import { useId } from 'react';
import { NAMES } from '../../../../../shared/utils/names';
import { actionIntentOf } from '../../../../actions/actionIntentOf';
import type { MailCodeCheck } from '../../../work/mailChatTypes';

type Props = {
  readonly check: MailCodeCheck;
  readonly onCheck: () => void;
  readonly onStop: () => void;
};

const NOTES = {
  offered: 'The agent gets your question and this, and only reads',
  running: 'Reading your code',
  failed: null,
} as const satisfies Record<Exclude<MailCodeCheck['status'], 'done'>, string | null>;

export const MailDockCheck = ({ check, onCheck, onStop }: Props) => {
  const errorId = useId();
  if (check.status === 'done') {
    return (
      <>
        <p className="min-w-0 whitespace-pre-line break-words text-ui text-foreground">
          {check.found}
        </p>
        <span className="text-meta text-faint-foreground">
          {`${check.readBy?.label ?? 'An agent'}, from your code`}
        </span>
      </>
    );
  }
  const isRunning = check.status === 'running';
  return (
    <div className="flex min-w-0 flex-col gap-tight rounded-md bg-fill p-default">
      <p className="min-w-0 break-words text-meta text-foreground">{check.account}</p>
      <div className="flex min-w-0 flex-wrap items-center justify-end gap-tight">
        <span className="min-w-0 flex-1 text-meta text-muted-foreground">
          {check.status === 'failed' ? (
            <FieldError id={errorId} error={check.error} />
          ) : (
            NOTES[check.status]
          )}
        </span>
        {isRunning ? (
          <Button variant="ghost" intent={actionIntentOf({ verb: NAMES.stop })} onClick={onStop}>
            {NAMES.stop}
          </Button>
        ) : (
          <Button variant="secondary" onClick={onCheck}>
            {check.status === 'failed' ? NAMES.retry : 'Check in your code'}
          </Button>
        )}
      </div>
    </div>
  );
};
