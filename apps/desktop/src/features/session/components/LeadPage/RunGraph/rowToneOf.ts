import type { RunGraphRow, RunGraphStateKey } from '../../../../auto/graph/runGraphTypes';
import { WORK_STATE_TONE, type WorkState } from '../../../../../shared/utils/workStateTone';

type Params = {
  readonly row: Pick<RunGraphRow, 'stateKey' | 'story'>;
};

const WORK_STATE = {
  done: 'ready',
  failed: 'failed',
  timed_out: 'failed',
  refused: 'failed',
  stopped: 'failed',
  needs_you: 'needs-you',
  needs_approval: 'needs-you',
  blocked: 'needs-you',
  running: 'running',
  queued: 'idle',
  skipped: 'idle',
} as const satisfies Readonly<Record<RunGraphStateKey, WorkState>>;

export type RowTone = (typeof WORK_STATE_TONE)[(typeof WORK_STATE)[RunGraphStateKey]];

export const rowToneOf = ({ row }: Params): RowTone =>
  row.stateKey === 'done' && row.story.verdict === 'not_ok'
    ? WORK_STATE_TONE.failed
    : WORK_STATE_TONE[WORK_STATE[row.stateKey]];
