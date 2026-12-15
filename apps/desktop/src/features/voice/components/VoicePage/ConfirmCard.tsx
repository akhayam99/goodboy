import { useEffect, useRef } from 'react';
import { Button } from '@goodboy/ui';
import type { PendingConfirm } from '../../../commands/plan';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { NAMES } from '../../../../shared/utils/names';

type Props = {
  readonly confirm: PendingConfirm;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
};

export const ConfirmCard = ({ confirm, onConfirm, onCancel }: Props) => {
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    confirmRef.current?.focus();
  }, []);

  return (
    <div
      role="group"
      aria-label={confirm.text}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        onCancel();
      }}
      className="flex min-w-0 flex-col gap-default rounded-lg bg-subtle p-default"
    >
      <p className="text-ui text-foreground">{confirm.text}</p>
      <div className="flex flex-wrap items-center gap-tight">
        <Button
          ref={confirmRef}
          variant="primary"
          intent={actionIntentOf({ verb: confirm.verb })}
          size="sm"
          onClick={onConfirm}
        >
          {confirm.verb}
        </Button>
        <Button variant="quiet" size="sm" aria-label={NAMES.cancelVoiceStep} onClick={onCancel}>
          Cancel
        </Button>
        <span className="text-meta text-faint-foreground">
          Say yes or press Enter. Esc cancels.
        </span>
      </div>
    </div>
  );
};
