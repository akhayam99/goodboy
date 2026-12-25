import type { AppStore } from '../../store/store';
import { cardKeyOf } from './cardKeyOf';
import type { CardView } from './cardViewOf';

type Params = {
  readonly getState: () => AppStore;
  readonly view: CardView;
};

export const endCardStay = ({ getState, view }: Params): void => {
  if (view.kind === 'notice') {
    getState().voiceNoticeDismiss({ key: cardKeyOf({ view }) });
    return;
  }
  getState().voiceCardDismiss({ key: cardKeyOf({ view }) });
};
