import type { AppStore } from '../../store/store';
import { dictationHoldPort } from './dictationHoldPort';
import { restoreDictation } from './restoreDictation';

type Params = {
  readonly isByPerson?: boolean;
  readonly getState: () => AppStore;
};

export const cancelDictation = ({ getState, isByPerson = false }: Params): void => {
  const hold = dictationHoldPort.current;
  dictationHoldPort.current = null;
  if (hold !== null && (isByPerson || hold.settle === null)) {
    restoreDictation({ hold });
  }
  hold?.release();
  hold?.settle?.({ outcome: isByPerson ? 'dropped' : 'cut' });
  getState().voiceDictateEnd();
};
