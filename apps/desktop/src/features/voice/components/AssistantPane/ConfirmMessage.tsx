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
import { useConfirmWait } from '../../hooks/useConfirmWait';
import { isSpokenControlOn } from '../../isSpokenControlOn';
import { OUTSIDE_TEXT_REASON } from '../../outsideTextReason';
import { heldWatchCountOf } from '../../watch/heldWatchCountOf';
import { MoreWaiting } from './MoreWaiting';

type Props = {
  readonly planId: string;
  readonly stepIndex: number;
  readonly commandId: string;
  readonly confirm: PendingConfirm;
  readonly ports: VoicePorts;
};

export const ConfirmMessage = ({ planId, stepIndex, commandId, confirm, ports }: Props) => {
  const { pendingKeys, run } = usePendingAction();
  const wait = useConfirmWait({ planId, stepIndex });
  const isListening = useAppStore((state) => state.voiceListening !== null);
  const held = useAppStore((state) => heldWatchCountOf({ state, now: Date.now() }));
  useConfirmExpiry({ planId, stepIndex, askedAt: wait?.askedAt ?? null });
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
              refusedWord: wait?.refusedWord ?? null,
              isCutOff: wait?.isCutOff ?? false,
            })}
          </span>
        </div>
        <MoreWaiting count={held} />
      </div>
    </li>
  );
};
