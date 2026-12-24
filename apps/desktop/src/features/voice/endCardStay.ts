import type { AppStore } from '../../store/store';
import { cardKeyOf } from './cardKeyOf';
import type { CardView } from './cardViewOf';

type Params = {
  readonly getState: () => AppStore;
  readonly view: CardView;
};

export const endCardStay = ({ getState, view }: Params): void => {
  getState().voiceCardDismiss({ key: cardKeyOf({ view }) });
};
