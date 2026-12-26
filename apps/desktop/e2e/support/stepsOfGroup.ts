import type { DemoStep } from './demoStep';

type Params = {
  readonly steps: ReadonlyArray<DemoStep>;
};

type IndexParams = {
  readonly index: number;
};

type Group = readonly [DemoStep, ...ReadonlyArray<DemoStep>];

const groupOf = ({ steps }: Params): Group => {
  const [first, ...rest] = steps;
  if (first === undefined) {
    throw new Error('the demo has fewer than three groups with steps');
  }
  return [first, ...rest];
};

export const stepsOfGroup = ({ steps }: Params): readonly [Group, Group, Group] => {
  const ids = [...new Set(steps.map((step) => step.groupId))];
  const at = ({ index }: IndexParams): Group =>
    groupOf({ steps: steps.filter((step) => step.groupId === ids[index]) });
  return [at({ index: 0 }), at({ index: 1 }), at({ index: 2 })];
};
