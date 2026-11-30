import { isRecorderActive } from '../../../../../features/calendar/chip/isRecorderActive';
import { formatRecordingClock } from '../../../../../features/meeting-recorder/formatRecordingClock';
import { useMeetingRecorder } from '../../../../../features/meeting-recorder/hooks/useMeetingRecorder';
import { recordingClockMsOf } from '../../../../../features/meeting-recorder/recordingClockMsOf';
import { useNow } from '../../../../../shared/hooks/useNow';

type NowRecording = {
  readonly meetingKey: string | null;
  readonly isRecording: boolean;
  readonly isRunning: boolean;
  readonly clockMs: number;
  readonly clock: string | null;
};

export const useNowRecording = (): NowRecording => {
  const { snapshot, receivedAt } = useMeetingRecorder();
  const recording = snapshot !== null && isRecorderActive({ snapshot }) ? snapshot : null;
  const now = useNow(1_000, recording !== null);
  if (recording === null) {
    return { meetingKey: null, isRecording: false, isRunning: false, clockMs: 0, clock: null };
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
    clockMs,
    clock: formatRecordingClock({ ms: clockMs }),
  };
};
