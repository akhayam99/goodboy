import type { RunGraphRow } from '../../../../auto/graph/runGraphTypes';
import { WORK_STATE_TONE, type WorkState } from '../../../../../shared/utils/workStateTone';
import { rowConditionOf, type RowCondition } from '../../../work/rowConditionOf';

type Params = {
  readonly row: Pick<RunGraphRow, 'stateKey' | 'isSettled' | 'outcome' | 'closedAs' | 'story'>;
};

const WORK_STATE = {
  done: 'ready',
  notOk: 'failed',
  needsYou: 'needs-you',
  running: 'running',
  waiting: 'idle',
  stopped: 'idle',
  skipped: 'idle',
} as const satisfies Readonly<Record<RowCondition, WorkState>>;

export type RowTone = (typeof WORK_STATE_TONE)[(typeof WORK_STATE)[RowCondition]];

export const rowToneOf = ({ row }: Params): RowTone =>
  WORK_STATE_TONE[WORK_STATE[rowConditionOf({ row })]];
