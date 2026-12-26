import type { AppState } from '../../types';
import { autoClockOf } from '../auto-view/autoClockOf';
import type { AutoViewState } from '../auto-view/state';
import { unsentAnswersOf } from '../open-questions/unsentAnswersOf';
import type { WorkspaceFacts } from './loadWorkspaceFacts';

type FactsState = Pick<
  AppState,
  'sessionOpenQuestions' | 'sessionDismissedNextSteps' | 'pendingOpenQuestionDeliveries'
> &
  Pick<AutoViewState, 'autoTreeViews' | 'autoClockAt'>;

type Params = {
  readonly state: FactsState & Partial<Pick<AppState, 'windowPresence'>>;
  readonly facts: WorkspaceFacts;
  readonly now: number;
};

const pendingFromFacts = ({
  state,
  facts,
  now,
}: Params): AppState['pendingOpenQuestionDeliveries'] => {
  const undelivered = facts.undeliveredAnswers ?? [];
  return Object.fromEntries(
    [...new Set(undelivered.map((question) => question.sessionId))].flatMap((sessionId) => {
      const pending = unsentAnswersOf({
        sessionId,
        undelivered: undelivered.filter((question) => question.sessionId === sessionId),
        state,
        now,
      });
      return pending === null ? [] : [[sessionId, pending] as const];
    }),
  );
};

export const workspaceFactsPatchOf = ({ state, facts, now }: Params): FactsState => {
  const autoTreeViews = { ...state.autoTreeViews, ...facts.autoTreeViews };
  return {
    sessionOpenQuestions: { ...state.sessionOpenQuestions, ...facts.sessionOpenQuestions },
    pendingOpenQuestionDeliveries: {
      ...pendingFromFacts({ state, facts, now }),
      ...state.pendingOpenQuestionDeliveries,
    },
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
