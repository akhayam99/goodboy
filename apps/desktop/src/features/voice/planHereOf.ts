import type { AppStore } from '../../store/store';
import type { Plan } from '../commands/plan';
import { voiceWorkspaceOf } from './voiceWorkspaceOf';

type Params = {
  readonly state: AppStore;
};

export const planHereOf = ({ state }: Params): Plan | null => {
  const plan = state.voicePlan;
  const asked = plan?.steps.find((step) => step.status === 'needs');
  if (asked?.askedIn === undefined) {
    return plan;
  }
  return asked.askedIn === voiceWorkspaceOf({ state }) ? plan : null;
};
