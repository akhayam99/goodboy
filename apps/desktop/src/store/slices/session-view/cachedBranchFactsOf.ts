import type { Session } from '@goodboy/types';
import { countPerf } from '../../../shared/lib/countPerf';
import { PERF_COUNT_NAMES } from '../../../shared/lib/perfCountNames';
import { areStageReadsCurrent } from './areStageReadsCurrent';
import { branchFactsOf, type BranchFacts } from './branchFactsOf';
import { recordStageReads, type StageReads } from './recordStageReads';
import type { StageInfoState } from './stageInfoOf';

type Entry = {
  readonly reads: StageReads | null;
  readonly facts: BranchFacts;
  checkedAt: number;
};

type Snapshot = {
  state: object | null;
  generation: number;
  readonly values: Map<PropertyKey, unknown>;
};

const entries = new WeakMap<Session, Entry>();

const snapshot: Snapshot = { state: null, generation: 0, values: new Map() };

type StateParams = {
  readonly state: object;
};

const syncSnapshot = ({ state }: StateParams): void => {
  if (snapshot.state === state) {
    return;
  }
  snapshot.state = state;
  let hasChanged = false;
  for (const [key, value] of snapshot.values) {
    const next: unknown = Reflect.get(state, key);
    if (!Object.is(next, value)) {
      snapshot.values.set(key, next);
      hasChanged = true;
    }
  }
  countPerf({ name: PERF_COUNT_NAMES.stageReadsCompared, amount: snapshot.values.size });
  if (hasChanged) {
    snapshot.generation += 1;
  }
};

type RememberParams = {
  readonly state: object;
  readonly reads: StageReads | null;
};

const rememberKeys = ({ state, reads }: RememberParams): void => {
  for (const read of reads ?? []) {
    if (!snapshot.values.has(read.key)) {
      snapshot.values.set(read.key, Reflect.get(state, read.key));
    }
  }
};

type Params = {
  readonly state: StageInfoState;
  readonly session: Session;
};

export const cachedBranchFactsOf = ({ state, session }: Params): BranchFacts => {
  syncSnapshot({ state });
  const known = entries.get(session);
  if (known !== undefined && known.reads !== null) {
    if (known.checkedAt === snapshot.generation) {
      return known.facts;
    }
    if (areStageReadsCurrent({ reads: known.reads, state })) {
      known.checkedAt = snapshot.generation;
      return known.facts;
    }
  }
  const { value, reads } = recordStageReads({
    state,
    derive: ({ view }) => branchFactsOf({ state: view, sessionId: session.id }),
  });
  rememberKeys({ state, reads });
  entries.set(session, { reads, facts: value, checkedAt: snapshot.generation });
  return value;
};
