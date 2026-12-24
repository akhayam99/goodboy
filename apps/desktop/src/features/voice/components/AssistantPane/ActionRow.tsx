import { useMemo } from 'react';
import { Button } from '@goodboy/ui';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import { NAMES } from '../../../../shared/utils/names';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { actionViewOf } from '../../actionViewOf';
import { askedLineOf } from '../../askedLineOf';
import { canRepeatTurnOf } from '../../canRepeatTurnOf';
import { canRetryStepOf } from '../../canRetryStepOf';
import { CONFIRM_EXPIRED } from '../../confirmExpired';
import { doneTextOf } from '../../doneTextOf';
import { useStepAsk } from '../../hooks/useStepAsk';
import { stepTargetOf } from '../../stepTargetOf';
import { ActionGlyph } from './ActionGlyph';
import { AskedSentence } from './AskedSentence';
import { ClarifyMessage } from './ClarifyMessage';
import { ConfirmMessage } from './ConfirmMessage';

type Props = {
  readonly turnId: string;
  readonly stepIndex: number;
  readonly ports: VoicePorts;
};

export const ActionRow = ({ turnId, stepIndex, ports }: Props) => {
  const { pendingKeys, run } = usePendingAction();
  const stored = useAppStore((state) => state.voiceTurns[turnId]?.steps[stepIndex]);
  const live = useAppStore((state) =>
    state.voicePlan?.id === turnId ? state.voicePlan.steps[stepIndex] : undefined,
  );
  const canRetry = useAppStore((state) => {
    const turn = state.voiceTurns[turnId];
    const isLiveFailure = state.voicePlan?.id === turnId && state.voicePlan.status === 'failed';
    return isLiveFailure || (turn !== undefined && canRepeatTurnOf({ entry: turn }));
  });
  const { pending, asked } = useStepAsk({ turnId, stepIndex });
  const commandId = live?.commandId ?? stored?.commandId;
  const command = ports.commands.find((candidate) => candidate.id === commandId);
  const target = useMemo(
    () =>
      live === undefined
        ? null
        : stepTargetOf({ step: live, command, state: useAppStore.getState(), now: Date.now() }),
    [live, command],
  );
  const view = actionViewOf({ live, stored, command, target });
  if (pending?.kind === 'confirm' && commandId !== undefined) {
    return (
      <ConfirmMessage
        planId={turnId}
        stepIndex={stepIndex}
        commandId={commandId}
        confirm={pending}
        ports={ports}
      />
    );
  }
  if (pending?.kind === 'clarify') {
    return <ClarifyMessage planId={turnId} stepIndex={stepIndex} clarify={pending} ports={ports} />;
  }
  if (view === null) {
    return null;
  }
  const key = `${turnId}:${stepIndex}`;
  const isBusy = pendingKeys.has(key);
  const undo = view.canUndo ? (
    <Button
      variant="quiet"
      size="sm"
      aria-label={NAMES.undoVoiceCommand}
      isBusy={isBusy}
      onClick={() => {
        void run({
          key,
          failureTitle: NAMES.undoVoiceCommand,
          task: () =>
            useAppStore.getState().undoHistoryEntry({ entryId: turnId, stepIndex, ports }),
        });
      }}
    >
      Undo
    </Button>
  ) : null;
  const isExpired = (live?.reason ?? stored?.reason) === CONFIRM_EXPIRED;
  const retry =
    canRetry &&
    (view.status === 'failed' || isExpired) &&
    canRetryStepOf({ reason: view.reason }) ? (
      <Button
        variant="quiet"
        size="sm"
        aria-label={NAMES.retryVoiceStep}
        isBusy={isBusy}
        onClick={() => {
          void run({
            key,
            failureTitle: NAMES.retryVoiceStep,
            task: () => useAppStore.getState().retryHistoryEntry({ entryId: turnId, ports }),
          });
        }}
      >
        {isExpired ? 'Ask again' : 'Retry'}
      </Button>
    ) : null;
  const isLineReplaced = view.status === 'undone' && view.meta !== null;
  const text = isLineReplaced
    ? (view.meta ?? view.text)
    : view.status === 'done'
      ? (doneTextOf({ text: view.text }) ?? view.text)
      : view.text;
  const reason =
    view.status === 'failed' || view.status === 'skipped' || isExpired ? view.meta : null;
  const action = retry ?? undo;
  const line = (
    <li data-voice-step={view.status} className="flex min-w-0 items-start gap-tight">
      <ActionGlyph status={view.status} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="line-clamp-2 text-meta text-muted-foreground">{text}</span>
        {reason === null ? null : <span className="text-meta text-faint-foreground">{reason}</span>}
      </span>
      {action === null ? null : (
        <span data-step-action="" className="flex h-[1lh] shrink-0 items-center text-meta">
          {action}
        </span>
      )}
    </li>
  );
  const sentence = askedLineOf({ asked, text: view.text });
  return sentence === null ? (
    line
  ) : (
    <>
      <AskedSentence text={sentence} />
      {line}
    </>
  );
};
