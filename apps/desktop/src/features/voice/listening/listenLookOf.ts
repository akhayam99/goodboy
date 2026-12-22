import type { VoiceListening } from '../../../store/slices/voice/state';

export type ListenLook = 'off' | 'on' | 'paused';

type Params = {
  readonly listening: VoiceListening | null | undefined;
};

export const listenLookOf = ({ listening }: Params): ListenLook => {
  if (listening == null) {
    return 'off';
  }
  return listening.state === 'paused' || listening.isAway ? 'paused' : 'on';
};
