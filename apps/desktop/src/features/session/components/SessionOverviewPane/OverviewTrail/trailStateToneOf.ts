import type { Tone } from '@goodboy/ui';
import type { SpineState } from '../../../timeline/sessionSpineTypes';
import { WORK_STATE_TONE } from '../../../../../shared/utils/workStateTone';

type Params = {
  readonly state: SpineState;
};

const TONE_OF: Readonly<Record<SpineState, Tone>> = {
  done: WORK_STATE_TONE.idle,
  running: WORK_STATE_TONE.running,
  failed: WORK_STATE_TONE.failed,
  timedOut: WORK_STATE_TONE.failed,
  refused: WORK_STATE_TONE.failed,
  needsYou: WORK_STATE_TONE['needs-you'],
  needsApproval: WORK_STATE_TONE['needs-you'],
  paused: WORK_STATE_TONE['needs-you'],
  stopped: WORK_STATE_TONE.idle,
  blocked: WORK_STATE_TONE.idle,
  queued: WORK_STATE_TONE.idle,
  skipped: WORK_STATE_TONE.idle,
};

export const trailStateToneOf = ({ state }: Params): Tone => TONE_OF[state];
