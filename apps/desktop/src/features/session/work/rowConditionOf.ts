import type { RunGraphRow, RunGraphStateKey } from '../../auto/graph/runGraphTypes';

type Params = {
  readonly row: Pick<RunGraphRow, 'stateKey' | 'isSettled' | 'outcome' | 'closedAs'> & {
    readonly story: Pick<RunGraphRow['story'], 'verdict'>;
  };
};

export type RowCondition =
  'needsYou' | 'running' | 'waiting' | 'notOk' | 'stopped' | 'skipped' | 'done';

const CONDITION: Readonly<Record<RunGraphStateKey, RowCondition>> = {
  done: 'done',
  failed: 'notOk',
  timed_out: 'notOk',
  refused: 'notOk',
  blocked: 'needsYou',
  needs_you: 'needsYou',
  needs_approval: 'needsYou',
  running: 'running',
  queued: 'waiting',
  stopped: 'stopped',
  skipped: 'skipped',
};

export const rowConditionOf = ({ row }: Params): RowCondition => {
  if (row.stateKey === 'blocked' && row.isSettled) {
    return 'notOk';
  }
  const isLost = row.closedAs === null && (row.outcome === 'failed' || row.outcome === 'timed_out');
  return row.stateKey === 'done' && (row.story.verdict === 'not_ok' || isLost)
    ? 'notOk'
    : CONDITION[row.stateKey];
};
