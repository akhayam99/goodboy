import type { VoiceListening } from '../../../store/slices/voice/state';

type Params = {
  readonly listening: VoiceListening | null;
};

export const boxPlaceholderOf = ({ listening }: Params): string | null => {
  if (listening === null) {
    return null;
  }
  return listening.isAway
    ? 'Paused while another app is in front.'
    : 'Listening. Speak, or type here.';
};
