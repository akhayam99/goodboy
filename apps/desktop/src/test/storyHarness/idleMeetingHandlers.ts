import { IDLE_PRESENCE_SNAPSHOT } from './idlePresenceSnapshot';
import { IDLE_RECORDER_SNAPSHOT } from './idleRecorderSnapshot';

export const IDLE_MEETING_HANDLERS = {
  meeting_recorder_state: IDLE_RECORDER_SNAPSHOT,
  meeting_recorder_set_mic: IDLE_RECORDER_SNAPSHOT,
  call_presence_snapshot: IDLE_PRESENCE_SNAPSHOT,
  call_presence_watch: IDLE_PRESENCE_SNAPSHOT,
  call_presence_expect: null,
};
