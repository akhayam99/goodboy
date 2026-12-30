import type { TaskAsk } from './types';

type Params = {
  readonly ask: TaskAsk;
};

export const isDefaultList = ({ ask }: Params): boolean =>
  ask.phrases.length === 0 && ask.project.length === 0 && ask.tracker === '' && ask.whose === null;
