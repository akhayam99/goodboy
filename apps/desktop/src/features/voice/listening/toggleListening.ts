import type { AppStore } from '../../../store/store';
import { startListening } from './startListening';
import { stopListening } from './stopListening';

type Params = {
  readonly getState: () => AppStore;
};

export const toggleListening = ({ getState }: Params): void => {
  if (getState().voiceListening !== null) {
    stopListening({ getState, note: null });
    return;
  }
  void startListening({ getState });
};
