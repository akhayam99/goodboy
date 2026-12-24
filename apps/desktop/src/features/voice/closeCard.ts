import type { AppStore } from '../../store/store';
import { cardKeyOf } from './cardKeyOf';
import type { CardView } from './cardViewOf';
import { stopListening } from './listening/stopListening';
import { planHereOf } from './planHereOf';

type Params = {
  readonly getState: () => AppStore;
  readonly view: CardView;
};

export const closeCard = ({ getState, view }: Params): void => {
  const state = getState();
  const plan = planHereOf({ state });
  if (plan !== null && plan.status === 'needs') {
    void state.cancelPlan({ planId: plan.id });
  }
  stopListening({ getState, note: null });
  state.voiceCardDismiss({ key: cardKeyOf({ view }) });
};
