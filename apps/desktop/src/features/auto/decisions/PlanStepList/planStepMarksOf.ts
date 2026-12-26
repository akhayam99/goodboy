import type { PlanStep } from './planStep';

export type PlanStepMark = 'New' | 'Changed';

type Params = {
  readonly steps: ReadonlyArray<PlanStep>;
  readonly before: ReadonlyArray<PlanStep>;
};

export const planStepMarksOf = ({ steps, before }: Params): ReadonlyArray<PlanStepMark | null> => {
  const titles = new Set(steps.map(({ title }) => title.trim()));
  const replaced = before.filter(({ title }) => !titles.has(title.trim()));
  return steps.map((step) => {
    const sameTitle = before.filter(({ title }) => title.trim() === step.title.trim());
    if (sameTitle.length > 0) {
      const isSame = sameTitle.some(
        ({ instructions }) => instructions.trim() === step.instructions.trim(),
      );
      return isSame ? null : 'Changed';
    }
    const isRenamed = replaced.some(
      (old) =>
        (old.id !== undefined && old.id === step.id) ||
        old.instructions.trim() === step.instructions.trim(),
    );
    return isRenamed ? 'Changed' : 'New';
  });
};
