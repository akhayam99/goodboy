import { Button, FieldError } from '@goodboy/ui';
import { useId } from 'react';
import type { BugAccount, LookHold } from '../../../../bug/bugLookTypes';
import { LookAccountLines } from './LookAccountLines';

type Props = {
  readonly account: BugAccount;
  readonly hold: LookHold;
  readonly error: string | null;
  readonly label: string;
  readonly isDisabled: boolean;
  readonly onStart: () => void;
};

const NOTE = 'The Chat agent gets only this, and only reads';
const NONE_HELD = 'No provider can be held to your projects, so it waits for you';

export const LookAccount = ({ account, hold, error, label, isDisabled, onStart }: Props) => {
  const errorId = useId();
  const note = hold === 'none-held' ? NONE_HELD : NOTE;
  return (
    <div className="flex min-w-0 flex-col gap-default rounded-md bg-fill p-default @max-[320px]:p-tight">
      <LookAccountLines account={account} />
      <div className="flex min-w-0 flex-wrap items-center justify-end gap-tight">
        <span className="min-w-0 flex-1 text-meta text-muted-foreground @max-[320px]:basis-full">
          {error === null ? note : <FieldError id={errorId} error={error} />}
        </span>
        <Button variant="secondary" disabled={isDisabled} onClick={onStart}>
          {label}
        </Button>
      </div>
    </div>
  );
};
