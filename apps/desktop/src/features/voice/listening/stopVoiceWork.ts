import type { AppStore } from '../../../store/store';

type Params = {
  readonly getState: () => AppStore;
};

export const stopVoiceWork = ({ getState }: Params): void => {
  const state = getState();
  state.voiceSpokenForget();
  if (state.voiceLoop?.status === 'working' || state.voiceLoop?.status === 'acting') {
    void state.cancelVoiceLoop();
    return;
  }
  if (state.voicePlan !== null) {
    void state.cancelPlan({ planId: state.voicePlan.id });
  }
};
