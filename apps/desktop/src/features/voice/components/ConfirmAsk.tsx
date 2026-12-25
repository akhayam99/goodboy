import { Button, KeyHint, cn } from '@goodboy/ui';
import type { PendingConfirm } from '../../commands/plan';
import type { VoicePorts } from '../../commands/voicePorts';
import { actionIntentOf } from '../../actions/actionIntentOf';
import { usePendingAction } from '../../../shared/hooks/usePendingAction';
import { shortcutGlyphs } from '../../../shared/keyboard/registry';
import { NAMES } from '../../../shared/utils/names';
import { useAppStore } from '../../../store';
import { useConfirmExpiry } from '../hooks/useConfirmExpiry';
import { useConfirmWait } from '../hooks/useConfirmWait';
import { useStepKeys } from '../hooks/useStepKeys';
import { useStepWord } from '../hooks/useStepWord';
import { OUTSIDE_TEXT_REASON } from '../outsideTextReason';
import { ActText } from './ActText';
import { SpokenWord } from './SpokenWord';

type Props = {
  readonly planId: string;
  readonly stepIndex: number;
  readonly question: string;
  readonly verb: string;
  readonly reason: PendingConfirm['reason'] | undefined;
  readonly isShort?: boolean;
  readonly ports: VoicePorts;
};

export const ConfirmAsk = ({
  planId,
  stepIndex,
  question,
  verb,
  reason,
  isShort = false,
  ports,
}: Props) => {
  const { pendingKeys, run } = usePendingAction();
  const wait = useConfirmWait({ planId, stepIndex });
  const { word, refusal } = useStepWord({ planId, stepIndex, verb, ports });
  const hasKeys = useStepKeys();
  useConfirmExpiry({ planId, stepIndex, askedAt: wait?.askedAt ?? null });
  const confirmKey = `${planId}:${stepIndex}:confirm`;
  const cancelKey = `${planId}:${stepIndex}:cancel`;
  return (
    <div role="group" aria-label={question} className="flex min-w-0 flex-col gap-tight">
      <p className={cn('text-prose break-words text-foreground', isShort && 'line-clamp-3')}>
        <ActText text={question} />
      </p>
      {reason === 'outsideText' ? (
        <p data-voice-confirm-reason="" className="text-meta text-muted-foreground">
          {OUTSIDE_TEXT_REASON}
        </p>
      ) : null}
      <div className="flex min-w-0 flex-wrap items-center gap-tight">
        <Button
          variant="primary"
          intent={actionIntentOf({ verb })}
          size="sm"
          isBusy={pendingKeys.has(confirmKey)}
          onClick={() => {
            void run({
              key: confirmKey,
              failureTitle: verb,
              task: () => useAppStore.getState().confirmStep({ planId, stepIndex }),
            });
          }}
        >
          {verb}
          {hasKeys ? <KeyHint keys={shortcutGlyphs('voice.confirmStep')} isOnTone /> : null}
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
          {hasKeys ? <KeyHint keys="Esc" /> : null}
        </Button>
        {refusal === null && word !== null ? <SpokenWord word={word} /> : null}
        {refusal === null ? null : (
          <span
            data-voice-refusal=""
            role="status"
            className="min-w-0 text-meta text-muted-foreground"
          >
            {refusal}
          </span>
        )}
      </div>
    </div>
  );
};
