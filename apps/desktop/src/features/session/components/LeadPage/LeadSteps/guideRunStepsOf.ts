import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import type { RunStepRow, RunSteps } from './runStepsTypes';
import { stepLinesOf, type StepState } from './stepLinesOf';

type Params = {
  readonly view: AutoTreeView;
};

const PROGRESS = {
  done: 'done',
  running: 'running',
  attention: 'needsYou',
  queued: 'waiting',
  skipped: null,
  added: null,
} as const satisfies Readonly<Record<StepState, RunStepRow['state'] | null>>;

export const guideRunStepsOf = ({ view }: Params): RunSteps | null => {
  const guide = view.guide ?? null;
  if (guide === null || guide.steps.length === 0) {
    return null;
  }
  const lines = stepLinesOf({ guide, delegations: view.delegations });
  const rows = lines.flatMap(({ name, state }): ReadonlyArray<RunStepRow> => {
    const progress = PROGRESS[state];
    return progress === null ? [] : [{ name, state: progress }];
  });
  return {
    heading: 'Usual steps',
    counts: {
      total: rows.length,
      done: rows.filter(({ state }) => state === 'done').length,
      needsYou: rows.filter(({ state }) => state === 'needsYou').length,
      failed: 0,
      stopped: 0,
    },
    rows,
    notes: lines.flatMap(({ name, reason }) => (reason === null ? [] : [`${name}. ${reason}`])),
  };
};
