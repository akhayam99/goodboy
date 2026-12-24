import { useEffect } from 'react';
import { Button } from '@goodboy/ui';
import type { PendingConfirm } from '../../../commands/plan';
import type { VoicePorts } from '../../../commands/voicePorts';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { riskOf } from '../../../commands/riskOf';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { NAMES } from '../../../../shared/utils/names';
import { useAppStore } from '../../../../store';
import { confirmHintOf } from '../../confirmHintOf';
import { useConfirmExpiry } from '../../hooks/useConfirmExpiry';
import { isSpokenControlOn } from '../../isSpokenControlOn';
import { heldWatchCountOf } from '../../watch/heldWatchCountOf';
import { MoreWaiting } from './MoreWaiting';

const OUTSIDE_TEXT_REASON = 'It asks because this conversation read text from outside the app.';

type Props = {
  readonly planId: string;
  readonly stepIndex: number;
  readonly commandId: string;
  readonly confirm: PendingConfirm;
  readonly ports: VoicePorts;
};

export const ConfirmMessage = ({ planId, stepIndex, commandId, confirm, ports }: Props) => {
  const { pendingKeys, run } = usePendingAction();
  const askedAt = useAppStore((state) => {
    const wait = state.voiceConfirmWait;
    return wait?.planId === planId && wait.stepIndex === stepIndex ? wait.askedAt : null;
  });
  const refusedWord = useAppStore((state) => {
    const wait = state.voiceConfirmWait;
    return wait?.planId === planId && wait.stepIndex === stepIndex ? wait.refusedWord : null;
  });
  const isCutOff = useAppStore((state) => {
    const wait = state.voiceConfirmWait;
    return wait?.planId === planId && wait.stepIndex === stepIndex && wait.isCutOff;
  });
  const isListening = useAppStore((state) => state.voiceListening !== null);
  const held = useAppStore((state) => heldWatchCountOf({ state, now: Date.now() }));
  useConfirmExpiry({ planId, stepIndex, askedAt });
  useEffect(() => {
    useAppStore.getState().renewConfirmWait({ planId, stepIndex });
  }, [planId, stepIndex]);
  const confirmKey = `${planId}:${stepIndex}:confirm`;
  const cancelKey = `${planId}:${stepIndex}:cancel`;
  const command = ports.commands.find((candidate) => candidate.id === commandId);
  const isStrict = command !== undefined && riskOf({ command }) === 'confirm';
  const isSpoken = isSpokenControlOn({ commands: ports.commands });
  return (
    <li
      data-voice-card="message"
      data-voice-confirm=""
      className="flex min-w-0 flex-col rounded-lg bg-subtle p-default"
    >
      <div role="group" aria-label={confirm.text} className="flex min-w-0 flex-col gap-default">
        <p className="text-prose text-foreground">{confirm.text}</p>
        {confirm.reason === 'outsideText' ? (
          <p data-voice-confirm-reason="" className="text-meta text-muted-foreground">
            {OUTSIDE_TEXT_REASON}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-tight">
          <Button
            variant="primary"
            intent={actionIntentOf({ verb: confirm.verb })}
            size="sm"
            isBusy={pendingKeys.has(confirmKey)}
            onClick={() => {
              void run({
                key: confirmKey,
                failureTitle: confirm.verb,
                task: () => useAppStore.getState().confirmStep({ planId, stepIndex }),
              });
            }}
          >
            {confirm.verb}
          </Button>
          <Button
            variant="quiet"
            size="sm"
            aria-label={NAMES.cancelVoiceSteps}
            isBusy={pendingKeys.has(cancelKey)}
            onClick={() => {
              void run({
                key: cancelKey,
                failureTitle: NAMES.cancelVoiceSteps,
                task: () => useAppStore.getState().cancelPlan({ planId }),
              });
            }}
          >
            Cancel
          </Button>
          <span className="text-meta text-faint-foreground">
            {confirmHintOf({
              verb: confirm.verb,
              isSpoken,
              isStrict,
              isListening,
              refusedWord,
              isCutOff,
            })}
          </span>
        </div>
        <MoreWaiting count={held} />
      </div>
    </li>
  );
};
