import { formatError } from '@goodboy/ui';
import { STORAGE_KEYS } from '../../../shared/lib/storage-keys';
import { LISTEN_NOTES } from './listenNotes';
import { LISTEN_TOLD } from './listenTold';

type Params = {
  readonly text: string;
};

export const markNoteSeen = ({ text }: Params): void => {
  if (text !== LISTEN_NOTES.sends) {
    return;
  }
  try {
    localStorage.setItem(STORAGE_KEYS.voiceListenTold, LISTEN_TOLD);
  } catch (error: unknown) {
    console.warn(`the first listening note shows again next time: ${formatError(error)}`);
  }
};
