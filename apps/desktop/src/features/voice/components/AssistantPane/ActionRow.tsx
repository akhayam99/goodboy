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
import { coveredIndexesOf } from '../../coveredIndexesOf';
import { useStepAsk } from '../../hooks/useStepAsk';
import { stepTargetOf } from '../../stepTargetOf';
import { ActLine } from '../ActLine';
import { AskedSentence } from './AskedSentence';
import { ClarifyMessage } from './ClarifyMessage';
import { ConfirmMessage } from './ConfirmMessage';

type Props = {
  readonly turnId: string;
  readonly stepIndex: number;
  readonly isInList: boolean;
  readonly ports: VoicePorts;
};

export const ActionRow = ({ turnId, stepIndex, isInList, ports }: Props) => {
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
  const isCovered = useAppStore(
    (state) =>
      state.voicePlan?.id === turnId &&
      coveredIndexesOf({ plan: state.voicePlan }).includes(stepIndex),
  );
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
  if (pending?.kind === 'confirm') {
    return (
      <ConfirmMessage
        planId={turnId}
        stepIndex={stepIndex}
        confirm={pending}
        isInList={isInList}
        ports={ports}
      />
    );
  }
  if (pending?.kind === 'clarify') {
    return (
      <ClarifyMessage
        planId={turnId}
        stepIndex={stepIndex}
        clarify={pending}
        isInList={isInList}
        ports={ports}
      />
    );
  }
  if (view === null || isCovered) {
    return null;
  }
  const key = `${turnId}:${stepIndex}`;
  const isBusy = pendingKeys.has(key);
  const undo = view.canUndo ? (
    <Button
      variant="quiet"
      size="sm"
      isFlush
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
        isFlush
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
  const text = view.status === 'undone' ? (view.meta ?? view.text) : view.text;
  const reason =
    view.status === 'failed' || view.status === 'skipped' || isExpired ? view.meta : null;
  const line = <ActLine status={view.status} text={text} reason={reason} action={retry ?? undo} />;
  const sentence = isInList ? null : askedLineOf({ asked, text: view.text });
  return sentence === null ? (
    line
  ) : (
    <>
      <AskedSentence text={sentence} />
      {line}
    </>
  );
};
