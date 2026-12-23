import type { AppStore } from '../../../store/store';
import type { VoiceSpoken } from '../../../store/slices/voice/state';
import { planHereOf } from '../planHereOf';
import { isVoiceWorking } from './isVoiceWorking';

export type SpokenStep =
  | { readonly kind: 'wait' }
  | { readonly kind: 'run'; readonly isLate: boolean }
  | { readonly kind: 'join'; readonly heardId: string; readonly said: string };

type Params = {
  readonly state: AppStore;
  readonly spoken: VoiceSpoken;
};

const WAIT: SpokenStep = { kind: 'wait' };

export const spokenStepOf = ({ state, spoken }: Params): SpokenStep => {
  const asking = planHereOf({ state });
  if (asking !== null && asking.status === 'needs') {
    const askedAt = asking.steps.find((step) => step.status === 'needs')?.askedAt;
    return { kind: 'run', isLate: askedAt === undefined || spoken.startedAtMs < askedAt };
  }
  if (!isVoiceWorking({ state })) {
    return { kind: 'run', isLate: false };
  }
  const heard = state.voiceHeard;
  const loop = state.voiceLoop;
  if (heard === null || heard.source !== 'voice' || heard.id !== spoken.workingHeardId) {
    return WAIT;
  }
  if (state.voicePlan?.status === 'running') {
    return WAIT;
  }
  const isLoopActive = loop !== null && (loop.status === 'working' || loop.status === 'acting');
  if (!isLoopActive) {
    return heard.verdict === 'working'
      ? { kind: 'join', heardId: heard.id, said: heard.said }
      : WAIT;
  }
  const hasActed =
    loop.status === 'acting' ||
    loop.planId !== null ||
    loop.items.some((item) => item.kind === 'action');
  if (loop.id !== heard.id || hasActed) {
    return WAIT;
  }
  return { kind: 'join', heardId: heard.id, said: heard.said };
};
