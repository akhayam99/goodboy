import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
};

export const isWatchQuiet = ({ state }: Params): boolean => {
  if (state.voiceLoop !== null || state.voiceMic === 'listening' || state.voiceMic === 'working') {
    return false;
  }
  const plan = state.voicePlan;
  return plan === null || (plan.status !== 'running' && plan.status !== 'needs');
};
