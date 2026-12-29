import type { ProviderRunId, TurnEvent } from '@goodboy/types';
import { retryAsksOf } from '../permissions/retryAsksOf';
import type { ResolvedAsks } from '../turn/types';

type Params = {
  readonly events: ReadonlyArray<TurnEvent>;
  readonly runId: ProviderRunId;
};

export const storedDenialsOf = ({ events, runId }: Params): ResolvedAsks => {
  const { denied, held } = retryAsksOf({ events, runId });
  return { denied, held: held.filter(({ decision }) => decision === 'deny') };
};
