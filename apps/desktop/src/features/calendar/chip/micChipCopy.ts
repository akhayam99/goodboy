import { NAMES } from '../../../shared/utils/names';

export const MIC_CHIP_COPY = {
  pauseLabel: NAMES.muteMic,
  resumeLabel: 'Resume me',
  pausedLine: "I'm not writing your mic. I'm still transcribing the call.",
  aloneLine: "I'm not writing anything. Your mic is paused and I can't hear the call.",
  offWhilePausedLine: "I'm keeping your mic off. It stays off when I start again.",
} as const;
