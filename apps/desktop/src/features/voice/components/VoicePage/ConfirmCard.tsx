import { useEffect, useRef } from 'react';
import { Button } from '@goodboy/ui';
import type { PendingConfirm } from '../../../commands/plan';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { NAMES } from '../../../../shared/utils/names';
import { useAppStore } from '../../../../store';
import { confirmHintOf } from '../../confirmHintOf';
import { useConfirmExpiry } from '../../hooks/useConfirmExpiry';
import { useFocusReturn } from '../../hooks/useFocusReturn';

type Props = {
  readonly planId: string;
  readonly stepIndex: number;
  readonly confirm: PendingConfirm;
  readonly title?: string;
  readonly isStrict: boolean;
  readonly isSpoken: boolean;
  readonly shouldTakeFocus: boolean;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
};

export const ConfirmCard = ({
  planId,
  stepIndex,
  confirm,
  title,
  isStrict,
  isSpoken,
  shouldTakeFocus,
  onConfirm,
  onCancel,
}: Props) => {
  const confirmRef = useRef<HTMLButtonElement>(null);
  useFocusReturn({ target: () => (shouldTakeFocus ? confirmRef.current : null) });
  const askedAt = useAppStore((state) => {
    const wait = state.voiceConfirmWait;
    return wait?.planId === planId && wait.stepIndex === stepIndex ? wait.askedAt : null;
  });
  const refusedWord = useAppStore((state) => {
    const wait = state.voiceConfirmWait;
    return wait?.planId === planId && wait.stepIndex === stepIndex ? wait.refusedWord : null;
  });
  useConfirmExpiry({ planId, stepIndex, askedAt });
  useEffect(() => {
    useAppStore.getState().renewConfirmWait({ planId, stepIndex });
  }, [planId, stepIndex]);

  return (
    <div
      role="group"
      aria-label={confirm.text}
      data-voice-confirm=""
      className="flex min-w-0 flex-col gap-default rounded-lg bg-subtle p-default"
    >
      {title === undefined ? null : <p className="text-meta text-warning">{title}</p>}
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
          {confirmHintOf({ verb: confirm.verb, isSpoken, isStrict, refusedWord })}
        </span>
      </div>
    </div>
  );
};
