import type { RunGraphFold, RunGraphStateKey } from '../../../../auto/graph/runGraphTypes';

type Params = {
  readonly fold: RunGraphFold;
};

const ORDER: ReadonlyArray<RunGraphStateKey> = [
  'done',
  'failed',
  'refused',
  'stopped',
  'blocked',
  'timed_out',
  'skipped',
  'needs_you',
  'needs_approval',
  'running',
  'queued',
];

export const foldTitleOf = ({ fold }: Params): string => {
  const parts = ORDER.flatMap((key) => {
    const count = fold.countsByState[key] ?? 0;
    return count > 0 ? [`${count} ${key.replace('_', ' ')}`] : [];
  });
  const range =
    fold.firstNumber === fold.lastNumber
      ? `Agent ${fold.firstNumber}`
      : `Agents ${fold.firstNumber} to ${fold.lastNumber}`;
  return `${range}: ${parts.join(', ')}`;
};
