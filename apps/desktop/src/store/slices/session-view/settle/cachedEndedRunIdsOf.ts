import type { AgentId, SessionId } from '@goodboy/types';
import { areStageReadsCurrent } from '../areStageReadsCurrent';
import { recordStageReads, type StageReads } from '../recordStageReads';
import { endedRunIdsOf, type EndedRunIdsState } from './endedRunIdsOf';

type Entry = {
  readonly reads: StageReads | null;
  readonly ids: ReadonlyArray<AgentId>;
};

const entries = new Map<SessionId, Entry>();

type Params = {
  readonly state: EndedRunIdsState;
  readonly sessionId: SessionId;
};

type SameParams = {
  readonly first: ReadonlyArray<AgentId>;
  readonly second: ReadonlyArray<AgentId>;
};

const isSameIds = ({ first, second }: SameParams): boolean =>
  first.length === second.length && first.every((id, index) => id === second[index]);

export const cachedEndedRunIdsOf = ({ state, sessionId }: Params): ReadonlyArray<AgentId> => {
  const known = entries.get(sessionId);
  if (
    known !== undefined &&
    known.reads !== null &&
    areStageReadsCurrent({ reads: known.reads, state })
  ) {
    return known.ids;
  }
  const { value, reads } = recordStageReads({
    state,
    derive: ({ view }) => endedRunIdsOf({ state: view, sessionId }),
  });
  const ids =
    known !== undefined && isSameIds({ first: known.ids, second: value }) ? known.ids : value;
  entries.set(sessionId, { reads, ids });
  return ids;
};
