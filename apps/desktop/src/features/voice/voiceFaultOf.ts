import type { VoiceMic } from '../../store/slices/voice/state';
import { LISTEN_NOTES } from './listening/listenNotes';

type Params = {
  readonly kind: string;
  readonly message: string;
};

export type VoiceFault =
  | { readonly kind: 'mic'; readonly mic: VoiceMic }
  | { readonly kind: 'quiet' }
  | { readonly kind: 'failed'; readonly error: string; readonly isQuiet: boolean };

export const voiceFaultOf = ({ kind, message }: Params): VoiceFault => {
  if (kind === 'denied') {
    return { kind: 'mic', mic: 'blocked' };
  }
  if (kind === 'model_downloading') {
    return { kind: 'mic', mic: 'downloading' };
  }
  if (kind === 'cancelled' || kind === 'unknown_capture' || kind === 'holding') {
    return { kind: 'quiet' };
  }
  if (kind === 'meeting_recording') {
    return { kind: 'failed', error: LISTEN_NOTES.meeting, isQuiet: true };
  }
  if (kind === 'busy_in_other_window') {
    return { kind: 'failed', error: LISTEN_NOTES.busy, isQuiet: false };
  }
  return { kind: 'failed', error: message, isQuiet: false };
};
