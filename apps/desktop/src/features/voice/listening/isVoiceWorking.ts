import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
};

export const isVoiceWorking = ({ state }: Params): boolean =>
  state.voiceHeard?.verdict === 'working' ||
  state.voiceLoop?.status === 'working' ||
  state.voiceLoop?.status === 'acting' ||
  state.voicePlan?.status === 'running';
