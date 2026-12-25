import { STORAGE_KEYS } from '../../../shared/lib/storage-keys';
import type { VoiceListenNote } from '../../../store/slices/voice/state';
import { LISTEN_NOTES } from './listenNotes';
import { LISTEN_TOLD } from './listenTold';

export const firstListenNote = (): VoiceListenNote | null => {
  try {
    if (localStorage.getItem(STORAGE_KEYS.voiceListenTold) === LISTEN_TOLD) {
      return null;
    }
  } catch {
    return { text: LISTEN_NOTES.sends, isFault: false };
  }
  return { text: LISTEN_NOTES.sends, isFault: false };
};
