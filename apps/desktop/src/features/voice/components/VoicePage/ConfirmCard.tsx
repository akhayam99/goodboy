import { useRef } from 'react';
import { Button } from '@goodboy/ui';
import type { PendingConfirm } from '../../../commands/plan';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { NAMES } from '../../../../shared/utils/names';
import { useFocusReturn } from '../../hooks/useFocusReturn';

type Props = {
  readonly confirm: PendingConfirm;
  readonly isSpoken: boolean;
  readonly shouldTakeFocus: boolean;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
};

export const ConfirmCard = ({ confirm, isSpoken, shouldTakeFocus, onConfirm, onCancel }: Props) => {
  const confirmRef = useRef<HTMLButtonElement>(null);
  useFocusReturn({ target: () => (shouldTakeFocus ? confirmRef.current : null) });

  return (
    <div
      role="group"
      aria-label={confirm.text}
      data-voice-confirm=""
      className={
        confirm.isGuess === true
          ? 'flex min-w-0 flex-wrap items-center gap-tight'
          : 'flex min-w-0 flex-col gap-default rounded-lg bg-subtle p-default'
      }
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
        <Button variant="quiet" size="sm" aria-label={NAMES.cancelVoiceSteps} onClick={onCancel}>
          Cancel
        </Button>
        <span className="text-meta text-faint-foreground">
          {isSpoken ? 'Say yes or press Enter. Esc cancels.' : 'Press Enter. Esc cancels.'}
        </span>
      </div>
    </div>
  );
};
