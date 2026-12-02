import type { MeetingPauseCause } from '@goodboy/types';
import { isRecorderActive } from '../../../../../features/calendar/chip/isRecorderActive';
import { formatRecordingClock } from '../../../../../features/meeting-recorder/formatRecordingClock';
import { useMeetingRecorder } from '../../../../../features/meeting-recorder/hooks/useMeetingRecorder';
import { recordingClockMsOf } from '../../../../../features/meeting-recorder/recordingClockMsOf';
import { useNow } from '../../../../../shared/hooks/useNow';

type NowRecording = {
  readonly meetingKey: string | null;
  readonly isRecording: boolean;
  readonly isRunning: boolean;
  readonly isStopping: boolean;
  readonly isMicPaused: boolean;
  readonly pauseCause: MeetingPauseCause | null;
  readonly clockMs: number;
  readonly clock: string | null;
};

export const useNowRecording = (): NowRecording => {
  const { snapshot, receivedAt } = useMeetingRecorder();
  const recording = snapshot !== null && isRecorderActive({ snapshot }) ? snapshot : null;
  const now = useNow(1_000, recording !== null);
  if (recording === null) {
    return {
      meetingKey: null,
      isRecording: false,
      isRunning: false,
      isStopping: false,
      isMicPaused: false,
      pauseCause: null,
      clockMs: 0,
      clock: null,
    };
  }
  const isRunning = recording.state === 'recording';
  const clockMs = recordingClockMsOf({
    elapsedMs: recording.elapsedMs,
    runningSince: isRunning ? receivedAt : null,
    now,
  });
  return {
    meetingKey: recording.meetingKey,
    isRecording: true,
    isRunning,
    isStopping: recording.state === 'stopping',
    isMicPaused: recording.isMicPaused,
    pauseCause: recording.pauseCause,
    clockMs,
    clock: formatRecordingClock({ ms: clockMs }),
  };
};
