import type { TaskAsk } from './types';

type Params = {
  readonly ask: TaskAsk;
};

export const taskAskKeyOf = ({ ask }: Params): string => JSON.stringify(ask);
