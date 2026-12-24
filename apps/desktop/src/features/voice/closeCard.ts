import type { AppStore } from '../../store/store';
import { cardKeyOf } from './cardKeyOf';
import type { CardView } from './cardViewOf';
import { stopListening } from './listening/stopListening';
import { planHereOf } from './planHereOf';
import { stopReply } from './reply/stopReply';

type Params = {
  readonly getState: () => AppStore;
  readonly view: CardView;
};

export const closeCard = ({ getState, view }: Params): void => {
  stopReply({ getState });
  const state = getState();
  const plan = planHereOf({ state });
  if (plan !== null && plan.status === 'needs') {
    void state.cancelPlan({ planId: plan.id });
  }
  stopListening({ getState, note: null });
  state.voiceCardDismiss({ key: cardKeyOf({ view }) });
};
