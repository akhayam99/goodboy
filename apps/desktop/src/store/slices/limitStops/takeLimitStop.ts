import { readLimitContinuationState } from '@goodboy/db';
import type { LimitContinuationState, ProviderRunId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { claimLimitStop } from './claimLimitStop';
import { ownStarts } from './ownStarts';
import { releaseDeadLimitStops } from './releaseDeadLimitStops';

export type TakenLimitStop =
  | Readonly<{ kind: 'taken'; from: Exclude<LimitContinuationState, 'starting'> }>
  | Readonly<{ kind: 'nothing' | 'starting_here' | 'starting_elsewhere' }>;

type Params = {
  readonly runId: ProviderRunId;
};

export const takeLimitStop = async ({ runId }: Params): Promise<TakenLimitStop> => {
  if (ownStarts.has({ runId })) {
    return { kind: 'starting_here' };
  }
  const readState = () => readLimitContinuationState({ db: tauriDatabase, id: runId });
  let state = await readState();
  if (state === 'starting') {
    await releaseDeadLimitStops();
    state = await readState();
  }
  if (state === null) {
    return { kind: 'nothing' };
  }
  if (state !== 'starting' && (await claimLimitStop({ runId, from: state }))) {
    return { kind: 'taken', from: state };
  }
  if (ownStarts.has({ runId })) {
    return { kind: 'starting_here' };
  }
  return { kind: (await readState()) === 'starting' ? 'starting_elsewhere' : 'nothing' };
};
