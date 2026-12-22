import type { SessionId } from '@goodboy/types';
import { areStageReadsCurrent } from '../../slices/session-view/areStageReadsCurrent';
import { recordStageReads, type StageReads } from '../../slices/session-view/recordStageReads';
import {
  endedRunIdsOf,
  type EndedRunIdsState,
} from '../../slices/session-view/settle/endedRunIdsOf';
import { sessionRunStatesOf, type AgentRunState, type RunStatesState } from './sessionRunStatesOf';

type Entry = {
  readonly reads: StageReads | null;
  readonly runs: ReadonlyArray<AgentRunState>;
};

const NO_RUNS: ReadonlyArray<AgentRunState> = [];

const entries = new Map<SessionId, Entry>();

export type CachedRunStatesState = RunStatesState & EndedRunIdsState;

type Params = {
  readonly state: CachedRunStatesState;
  readonly sessionId: SessionId;
};

export const cachedSessionRunStatesOf = ({
  state,
  sessionId,
}: Params): ReadonlyArray<AgentRunState> => {
  if ((state.sessionPhaseRuns[sessionId]?.length ?? 0) === 0) {
    return NO_RUNS;
  }
  const known = entries.get(sessionId);
  if (
    known !== undefined &&
    known.reads !== null &&
    areStageReadsCurrent({ reads: known.reads, state })
  ) {
    return known.runs;
  }
  const { value, reads } = recordStageReads({
    state,
    derive: ({ view }) =>
      sessionRunStatesOf({
        state: view,
        sessionId,
        endedAgentIds: new Set(endedRunIdsOf({ state: view, sessionId })),
      }),
  });
  entries.set(sessionId, { reads, runs: value });
  return value;
};
