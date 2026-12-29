import { beforeTimeUp } from './beforeTimeUp';
import { timeLimitOf } from './timeLimitOf';

type Params<Value> = {
  readonly read: Promise<Value>;
  readonly limitMs?: number;
};

const HOST_LIMIT_MS = 6000;

export const withDeadline = <Value>({
  read,
  limitMs = HOST_LIMIT_MS,
}: Params<Value>): Promise<Value> => {
  const { timeUp, clear } = timeLimitOf({ limitMs });
  return beforeTimeUp({ read, timeUp }).finally(clear);
};
