import type { VoiceMic } from '../../store/slices/voice/state';

type Params = {
  readonly kind: string;
  readonly message: string;
};

export type VoiceFault =
  | { readonly kind: 'mic'; readonly mic: VoiceMic }
  | { readonly kind: 'quiet' }
  | { readonly kind: 'failed'; readonly error: string };

const BUSY_ERROR = 'Another Goodboy window is using the microphone.';

export const voiceFaultOf = ({ kind, message }: Params): VoiceFault => {
  if (kind === 'denied') {
    return { kind: 'mic', mic: 'blocked' };
  }
  if (kind === 'model_downloading') {
    return { kind: 'mic', mic: 'downloading' };
  }
  if (kind === 'cancelled' || kind === 'unknown_capture') {
    return { kind: 'quiet' };
  }
  if (kind === 'busy_in_other_window') {
    return { kind: 'failed', error: BUSY_ERROR };
  }
  return { kind: 'failed', error: message };
};
