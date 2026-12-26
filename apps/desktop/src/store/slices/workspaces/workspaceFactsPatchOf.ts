import type { AppState } from '../../types';
import { autoClockOf } from '../auto-view/autoClockOf';
import type { AutoViewState } from '../auto-view/state';
import { withUnsentAnswers } from '../open-questions/withUnsentAnswers';
import type { WorkspaceFacts } from './loadWorkspaceFacts';

type FactsState = Pick<
  AppState,
  'sessionOpenQuestions' | 'sessionDismissedNextSteps' | 'pendingOpenQuestionDeliveries'
> &
  Pick<AutoViewState, 'autoTreeViews' | 'autoClockAt'>;

type Params = {
  readonly state: FactsState & Partial<Pick<AppState, 'windowPresence' | 'isPresenceKnown'>>;
  readonly facts: WorkspaceFacts;
  readonly now: number;
};

export const workspaceFactsPatchOf = ({ state, facts, now }: Params): FactsState => {
  const autoTreeViews = { ...state.autoTreeViews, ...facts.autoTreeViews };
  return {
    sessionOpenQuestions: { ...state.sessionOpenQuestions, ...facts.sessionOpenQuestions },
    pendingOpenQuestionDeliveries:
      facts.undeliveredAnswers === null
        ? state.pendingOpenQuestionDeliveries
        : withUnsentAnswers({
            state,
            sessionIds: facts.sessionIds,
            undelivered: facts.undeliveredAnswers,
            now,
          }),
    sessionDismissedNextSteps: {
      ...state.sessionDismissedNextSteps,
      ...facts.sessionDismissedNextSteps,
    },
    autoTreeViews,
    autoClockAt: autoClockOf({
      views: Object.values(autoTreeViews).flat(),
      now,
      previous: state.autoClockAt,
    }),
  };
};
