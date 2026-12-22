import type { VoiceTurnItem } from '@goodboy/types';
import type { Plan } from '../../../features/commands/plan';
import type { VoiceLoopStatus } from '../../../features/voice/loop/voiceLoopTypes';
import type { VoiceHeardVerdict } from '../../../store/slices/voice/state';
import type { LoopOutcome } from './loopEvalTypes';

type Params = {
  readonly plan: Plan | null;
  readonly items: ReadonlyArray<VoiceTurnItem>;
  readonly loopStatus: VoiceLoopStatus | null;
  readonly verdict: VoiceHeardVerdict | null;
  readonly hasQuestion: boolean;
};

export const observedOutcomeOf = ({
  plan,
  items,
  loopStatus,
  verdict,
  hasQuestion,
}: Params): LoopOutcome => {
  if (verdict === 'failed' || loopStatus === 'failed') {
    return 'failed';
  }
  if (plan !== null && plan.steps.length > 0) {
    const isAsking = plan.steps.some((step) => step.pending !== null) || plan.status === 'needs';
    return isAsking ? 'waiting' : 'done';
  }
  if (hasQuestion || items.some((item) => item.kind === 'choice')) {
    return 'choice';
  }
  return items.some((item) => item.kind === 'answer') ? 'answer' : 'none';
};
