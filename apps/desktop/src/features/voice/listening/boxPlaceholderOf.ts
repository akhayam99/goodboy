import type { VoiceListening } from '../../../store/slices/voice/state';

type Params = {
  readonly listening: VoiceListening | null;
  readonly isReading: boolean;
};

export const boxPlaceholderOf = ({ listening, isReading }: Params): string | null => {
  if (listening === null) {
    return null;
  }
  if (listening.isAway) {
    return 'Paused while another app is in front.';
  }
  return isReading ? 'Paused while the answer is read.' : 'Listening. Speak, or type here.';
};
