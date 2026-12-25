import type { StepStatus } from '../commands/plan';
import { doingTextOf } from './doingTextOf';
import { doneTextOf } from './doneTextOf';

type Params = {
  readonly text: string;
  readonly status: StepStatus;
};

export const stepTextOf = ({ text, status }: Params): string => {
  if (status === 'done') {
    return doneTextOf({ text }) ?? text;
  }
  return status === 'running' ? (doingTextOf({ text }) ?? text) : text;
};
