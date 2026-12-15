import type { AppStore } from '../../store/store';
import { CHECK_STATE } from '../../store/slices/notifications/errorRecovery';
import { voiceMicPermission } from './commands/voiceMicPermission';
import type { MicPermission } from './voiceTypes';

type Params = {
  readonly getState: () => AppStore;
};

export const recheckMicPermission = async ({ getState }: Params): Promise<boolean> => {
  if (getState().voiceMic !== 'blocked') {
    return false;
  }
  let permission: MicPermission;
  try {
    permission = await voiceMicPermission();
  } catch (error: unknown) {
    void getState().reportError({
      title: "Couldn't check the microphone permission",
      error,
      recovery: CHECK_STATE,
      coalesceKey: 'voice-mic-permission',
      severity: 'warning',
    });
    return false;
  }
  if (permission === 'denied' || getState().voiceMic !== 'blocked') {
    return false;
  }
  getState().setVoiceMic({ mic: 'ready' });
  return true;
};
