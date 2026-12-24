import type { AppStore } from '../../../store/store';
import { planHereOf } from '../planHereOf';
import { isVoiceWorking } from './isVoiceWorking';

type Params = {
  readonly state: AppStore;
};

export const isAnswerPending = ({ state }: Params): boolean => {
  if (
    isVoiceWorking({ state }) ||
    state.voiceReplySpeaking !== null ||
    state.voiceSpoken.some((spoken) => spoken.isFinal)
  ) {
    return true;
  }
  const asking = planHereOf({ state });
  return (
    asking !== null &&
    asking.status === 'needs' &&
    asking.steps.some((step) => step.pending?.kind === 'confirm')
  );
};
