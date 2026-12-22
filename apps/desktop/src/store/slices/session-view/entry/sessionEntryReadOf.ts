import type { SessionId } from '@goodboy/types';
import { factReadOf, type FactRead } from '../../../../shared/lib/factRead';
import type { AppState } from '../../../types';

type Params = {
  readonly state: AppState;
  readonly sessionId: SessionId;
};

export const sessionEntryReadOf = ({ state, sessionId }: Params): FactRead => {
  const hasFullAgents =
    state.sessionPhaseRuns[sessionId] !== undefined && state.lightAgentSessions[sessionId] !== true;
  const parts: ReadonlyArray<FactRead> = [
    hasFullAgents,
    state.sessionPlans[sessionId] !== undefined,
    state.sessionEvents[sessionId] !== undefined,
    state.sessionOpenQuestions[sessionId] !== undefined,
    state.sessionNextStepOutcomes[sessionId] !== undefined,
    state.sessionLiveWork[sessionId] !== undefined,
  ].map((hasValue) => factReadOf({ hasValue, hasError: false }));
  return parts.every((part) => part === 'read') ? 'read' : 'reading';
};
