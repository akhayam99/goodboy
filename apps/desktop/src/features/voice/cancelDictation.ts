import type { AppStore } from '../../store/store';
import { dictationHoldPort } from './dictationHoldPort';
import { restoreDictation } from './restoreDictation';

type Params = {
  readonly getState: () => AppStore;
};

export const cancelDictation = ({ getState }: Params): void => {
  const hold = dictationHoldPort.current;
  dictationHoldPort.current = null;
  if (hold !== null) {
    restoreDictation({ hold });
  }
  getState().voiceDictateEnd();
};
