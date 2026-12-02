import { CALL_END_LIMITS } from './callEndLimits';

export const LEAVE_CHIP_COPY = {
  keepGoingLabel: 'Keep going',
  leftLine: 'You left the call. I paused.',
  leftEndingLine: "You left the call. I paused, and I'm stopping in",
  rejoinedLine: 'You rejoined. I resumed.',
  keptLine: `Kept going. I'll ignore the call for ${CALL_END_LIMITS.keepGoingMs / 60_000} minutes.`,
  endedLine: 'You left the call. I stopped and saved the transcript.',
} as const;
