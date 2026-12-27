import { NAMES } from '../../../shared/utils/names';
import { WORK_STATE_TONE } from '../../../shared/utils/workStateTone';
import type { WorkState } from './workTypes';

type Params = {
  readonly state: WorkState;
};

const WORD = {
  needsYou: { text: NAMES.needsYou, tone: WORK_STATE_TONE['needs-you'] },
  running: { text: NAMES.running, tone: WORK_STATE_TONE.running },
  notOk: { text: 'Not ok', tone: WORK_STATE_TONE.failed },
  stopped: { text: NAMES.stopped, tone: WORK_STATE_TONE.idle },
  done: { text: NAMES.done, tone: WORK_STATE_TONE.idle },
} as const satisfies Readonly<Record<WorkState, { readonly text: string; readonly tone: string }>>;

export const workStateWordOf = ({ state }: Params): (typeof WORD)[WorkState] => WORD[state];
