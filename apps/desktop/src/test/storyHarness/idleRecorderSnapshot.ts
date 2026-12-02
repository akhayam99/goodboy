import type { MeetingRecorderSnapshot } from '@goodboy/types';

export const IDLE_RECORDER_SNAPSHOT: MeetingRecorderSnapshot = {
  state: 'idle',
  revision: 0,
  meetingKey: null,
  elapsedMs: 0,
  mic: 'off',
  system: 'off',
  failure: null,
  notice: null,
  engine: 'ready',
  segmentCount: 0,
  hasHeardCall: false,
  isCaptureAvailable: true,
  isMicPaused: false,
  pauseCause: null,
  leaveEndAt: null,
  leftAt: null,
  rejoinUntil: null,
  keepGoingUntil: null,
};
