import type { ProviderRunId } from '@goodboy/types';

const starting = new Set<ProviderRunId>();

type RunParams = {
  readonly runId: ProviderRunId;
};

export const ownStarts = {
  has: ({ runId }: RunParams): boolean => starting.has(runId),
  open: ({ runId }: RunParams): void => {
    starting.add(runId);
  },
  close: ({ runId }: RunParams): void => {
    starting.delete(runId);
  },
  ids: (): ReadonlyArray<ProviderRunId> => [...starting],
};
