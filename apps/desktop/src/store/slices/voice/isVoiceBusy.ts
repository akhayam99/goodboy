import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
};

export const isVoiceBusy = ({ get }: Params): boolean => {
  const state = get();
  const status = state.voiceLoop?.status;
  return status === 'working' || status === 'acting' || state.voicePlan?.status === 'running';
};
