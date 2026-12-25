import { CircleCheck, CircleMinus } from '@goodboy/ui/icons';
import { Button, ICON_SIZE } from '@goodboy/ui';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import { NAMES } from '../../../../shared/utils/names';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { canRepeatTurnOf } from '../../canRepeatTurnOf';
import { VoiceFailureNotice } from './VoiceFailureNotice';

type Props = {
  readonly turnId: string;
  readonly text: string;
  readonly isStopped: boolean;
  readonly ports: VoicePorts;
};

export const EndLine = ({ turnId, text, isStopped, ports }: Props) => {
  const { pendingKeys, run } = usePendingAction();
  const canRetry = useAppStore((state) => {
    const turn = state.voiceTurns[turnId];
    return (
      state.voiceHeard?.id === turnId &&
      state.voiceHeard.verdict === 'failed' &&
      turn !== undefined &&
      canRepeatTurnOf({ entry: turn })
    );
  });
  const failure = useAppStore((state) =>
    state.voiceHeard?.id === turnId && state.voiceHeard.verdict === 'failed'
      ? (state.voiceHeard.failure ?? null)
      : null,
  );
  const retry = () => {
    void run({
      key: turnId,
      failureTitle: NAMES.retryVoiceCommand,
      task: () => useAppStore.getState().retryHistoryEntry({ entryId: turnId, ports }),
    });
  };
  if (failure !== null) {
    return (
      <VoiceFailureNotice
        failure={failure}
        isRetrying={pendingKeys.has(turnId)}
        onRetry={canRetry ? retry : null}
      />
    );
  }
  return (
    <div
      data-assistant-end={isStopped ? 'stopped' : 'done'}
      className="flex min-w-0 items-center gap-tight text-meta text-muted-foreground"
    >
      {isStopped ? (
        <CircleMinus size={ICON_SIZE.notice} aria-hidden className="shrink-0" />
      ) : (
        <CircleCheck size={ICON_SIZE.notice} aria-hidden className="shrink-0 text-success" />
      )}
      <span className="min-w-0 flex-1">{text}</span>
      {canRetry ? (
        <Button
          variant="quiet"
          size="sm"
          aria-label={NAMES.retryVoiceCommand}
          isBusy={pendingKeys.has(turnId)}
          onClick={retry}
        >
          Retry
        </Button>
      ) : null}
    </div>
  );
};
