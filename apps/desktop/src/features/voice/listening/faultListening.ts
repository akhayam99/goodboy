import type { CommandError } from '../../../shared/lib/invokeCommand';
import type { AppStore } from '../../../store/store';
import { voiceFaultOf } from '../voiceFaultOf';

type Params = {
  readonly error: CommandError;
  readonly getState: () => AppStore;
};

export const faultListening = ({ error, getState }: Params): void => {
  const fault = voiceFaultOf({ kind: error.kind, message: error.message });
  const state = getState();
  if (fault.kind === 'failed') {
    state.voiceListenEnd({ note: { text: fault.error, isFault: !fault.isQuiet } });
    return;
  }
  state.voiceListenEnd({ note: null });
  if (fault.kind === 'mic') {
    state.setVoiceMic({ mic: fault.mic });
  }
};
