import { Button } from '@goodboy/ui';
import type { Answer } from '../../../commands/answer';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import { answerRefreshKeyOf } from '../../../../store/slices/voice/answerRefreshKeyOf';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { useNow } from '../../../../shared/hooks/useNow';
import { asOfTextOf } from '../../asOfTextOf';
import { openAnswerTarget } from '../../openAnswerTarget';
import { AnswerFacts } from './AnswerFacts';
import { AnswerItems } from './AnswerItems';

type Props = {
  readonly answer: Answer;
  readonly planId: string;
  readonly stepIndex: number;
  readonly ports: VoicePorts;
  readonly isLive: boolean;
};

export const AnswerCard = ({ answer, planId, stepIndex, ports, isLive }: Props) => {
  const key = answerRefreshKeyOf({ planId, stepIndex });
  const refreshing = useAppStore((state) =>
    state.voiceAnswerRefresh?.key === key ? state.voiceAnswerRefresh : null,
  );
  const now = useNow(60_000);
  const asOf = asOfTextOf({ answer, now });
  const target = answer.target;
  const canRefresh =
    answer.refresh !== null &&
    (asOf !== null || refreshing?.error != null || answer.refresh.isOfferedNow === true);
  return (
    <div data-voice-answer="" className="flex min-w-0 flex-col gap-tight">
      <p
        role={isLive ? 'status' : undefined}
        aria-live={isLive ? 'polite' : undefined}
        className="text-body text-foreground"
      >
        {answer.headline}
      </p>
      {answer.facts.length === 0 ? null : <AnswerFacts facts={answer.facts} />}
      {answer.items.length === 0 ? null : (
        <AnswerItems items={answer.items} label={answer.headline} />
      )}
      <div className="flex min-w-0 items-center gap-tight">
        <span className="min-w-0 flex-1 truncate text-meta text-muted-foreground">
          {refreshing?.error ?? asOf ?? ''}
        </span>
        {canRefresh ? (
          <Button
            variant="quiet"
            size="sm"
            intent={actionIntentOf({ verb: 'Refresh' })}
            disabled={refreshing?.isRunning === true}
            onClick={() => void useAppStore.getState().refreshAnswer({ planId, stepIndex, ports })}
          >
            Refresh
          </Button>
        ) : null}
        {target === null ? null : (
          <Button
            variant="quiet"
            size="sm"
            intent={actionIntentOf({ verb: 'Open' })}
            onClick={() => openAnswerTarget({ target })}
          >
            Open
          </Button>
        )}
      </div>
    </div>
  );
};
