import { STORAGE_KEYS } from '../../../shared/lib/storage-keys';
import type { VoiceListenNote } from '../../../store/slices/voice/state';
import { LISTEN_NOTES } from './listenNotes';

const TOLD = '1';

export const firstListenNote = (): VoiceListenNote | null => {
  try {
    if (localStorage.getItem(STORAGE_KEYS.voiceListenTold) === TOLD) {
      return null;
    }
    localStorage.setItem(STORAGE_KEYS.voiceListenTold, TOLD);
  } catch {
    return { text: LISTEN_NOTES.sends, isFault: false };
  }
  return { text: LISTEN_NOTES.sends, isFault: false };
};
