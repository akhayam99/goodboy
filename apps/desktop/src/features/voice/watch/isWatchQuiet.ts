import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
};

export const isWatchQuiet = ({ state }: Params): boolean => {
  const loop = state.voiceLoop;
  const isThinking = loop !== null && (loop.status === 'working' || loop.status === 'acting');
  if (isThinking || state.voiceMic === 'listening' || state.voiceMic === 'working') {
    return false;
  }
  const plan = state.voicePlan;
  return plan === null || (plan.status !== 'running' && plan.status !== 'needs');
};
