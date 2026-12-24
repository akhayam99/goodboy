import type { AppStore } from '../../store/store';
import type { CardView } from './cardViewOf';
import { endCardStay } from './endCardStay';
import { stopListening } from './listening/stopListening';
import { planHereOf } from './planHereOf';
import { stopReply } from './reply/stopReply';

type Params = {
  readonly getState: () => AppStore;
  readonly view: CardView;
};

export const closeCard = ({ getState, view }: Params): void => {
  if (view.kind === 'notice') {
    endCardStay({ getState, view });
    return;
  }
  stopReply({ getState });
  const state = getState();
  const plan = planHereOf({ state });
  if (plan !== null && plan.status === 'needs') {
    void state.cancelPlan({ planId: plan.id });
  }
  stopListening({ getState, note: null });
  endCardStay({ getState, view });
};
