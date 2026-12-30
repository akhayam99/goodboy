import { Button, FieldError, type ButtonIntent } from '@goodboy/ui';
import { useId, type ReactNode } from 'react';
import { NAMES } from '../utils/names';
import type { DockCheckState } from './dockTypes';

type Props = {
  readonly check: DockCheckState;
  readonly foundView?: ReactNode;
  readonly stopIntent: ButtonIntent;
  readonly onCheck: () => void;
  readonly onStop: () => void;
};

const NOTES = {
  offered: 'The agent gets your question and this, and only reads',
  running: 'Reading your code',
  failed: null,
} as const satisfies Record<Exclude<DockCheckState['status'], 'done'>, string | null>;

export const DockCheck = ({ check, foundView, stopIntent, onCheck, onStop }: Props) => {
  const errorId = useId();
  if (check.status === 'done') {
    return (
      <>
        {foundView ?? (
          <p className="min-w-0 whitespace-pre-line break-words text-ui text-foreground">
            {check.found}
          </p>
        )}
        <span className="text-meta text-faint-foreground">
          {`${check.readBy?.label ?? 'An agent'}, from your code`}
        </span>
      </>
    );
  }
  const isRunning = check.status === 'running';
  return (
    <div className="flex min-w-0 flex-col gap-tight rounded-md bg-fill p-default @max-[320px]:p-tight">
      <p className="min-w-0 break-words text-meta text-foreground">{check.account}</p>
      <div className="flex min-w-0 flex-wrap items-center justify-end gap-tight">
        <span className="min-w-0 flex-1 text-meta text-muted-foreground @max-[320px]:basis-full">
          {check.status === 'failed' ? (
            <FieldError id={errorId} error={check.error} />
          ) : (
            NOTES[check.status]
          )}
        </span>
        {isRunning ? (
          <Button variant="ghost" intent={stopIntent} onClick={onStop}>
            {NAMES.stop}
          </Button>
        ) : (
          <Button variant="secondary" className="min-w-0 max-w-full" onClick={onCheck}>
            <span className="min-w-0 truncate">
              {check.status === 'failed' ? NAMES.retry : 'Check in your code'}
            </span>
          </Button>
        )}
      </div>
    </div>
  );
};
