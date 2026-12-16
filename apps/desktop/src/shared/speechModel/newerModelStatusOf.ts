import type { ModelStatus } from './transcribeTypes';

type Params = {
  readonly current: ModelStatus | null;
  readonly incoming: ModelStatus;
};

export const newerModelStatusOf = ({ current, incoming }: Params): ModelStatus => {
  if (current !== null && incoming.revision <= current.revision) {
    return current;
  }
  return incoming;
};
