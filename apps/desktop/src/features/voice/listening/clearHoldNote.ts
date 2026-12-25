import type { AppStore } from '../../../store/store';
import { LISTEN_NOTES } from './listenNotes';

type Params = {
  readonly getState: () => AppStore;
};

export const clearHoldNote = ({ getState }: Params): void => {
  if (getState().voiceListenNote?.text === LISTEN_NOTES.holdEnds) {
    getState().voiceListenTell({ note: null });
  }
};
