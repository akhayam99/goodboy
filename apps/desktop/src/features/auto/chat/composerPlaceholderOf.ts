import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { dockPlanOf } from '../dockPlanOf';
import { projectAskOf } from './projectAskOf';
import { waitingTextOf } from './waitingTextOf';

type Params = {
  readonly view: AutoTreeView;
};

export const composerPlaceholderOf = ({ view }: Params): string | undefined => {
  if (projectAskOf({ view }) !== null) {
    return 'Pick a project, or write to the Lead';
  }
  if (waitingTextOf({ view }) !== null) {
    return 'Message the Lead';
  }
  const plan = dockPlanOf({ view });
  if (plan?.kind === 'waiting') {
    return 'Message the Lead, or say what to change';
  }
  return plan === null ? undefined : 'Message the Lead';
};
