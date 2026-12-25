import type { StepStatus } from '../../commands/plan';
import { doneLineOf } from '../doneLineOf';

type EndedStep = {
  readonly status: StepStatus;
  readonly text: string;
};

type Params = {
  readonly steps: ReadonlyArray<EndedStep>;
};

type CountParams = {
  readonly count: number;
  readonly word: string;
};

const stepCountOf = ({ count, word }: CountParams): ReadonlyArray<string> =>
  count === 0 ? [] : [`${count} ${count === 1 ? 'step' : 'steps'} ${word}.`];

export const stepsEndOf = ({ steps }: Params): string => {
  const texts = steps.flatMap((step) => (step.status === 'done' ? [step.text] : []));
  const done = doneLineOf({ texts });
  return [
    ...(done === null ? stepCountOf({ count: texts.length, word: 'done' }) : [`${done}.`]),
    ...stepCountOf({
      count: steps.filter((step) => step.status === 'failed').length,
      word: 'failed',
    }),
    ...stepCountOf({
      count: steps.filter((step) => step.status === 'skipped').length,
      word: 'skipped',
    }),
  ].join(' ');
};
