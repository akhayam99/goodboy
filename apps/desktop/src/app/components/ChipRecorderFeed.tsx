import { useEffect } from 'react';
import { useCallChipRecorderStore } from '../../features/calendar/chip/callChipRecorderStore';
import { heardMarkOf } from '../../features/calendar/chip/heardMarkOf';
import { useMeetingRecorder } from '../../features/meeting-recorder/hooks/useMeetingRecorder';
import { useApplyTranscribeLanguage } from '../../features/transcribe/hooks/useApplyTranscribeLanguage';
import { useModelStatus } from '../../shared/hooks/useModelStatus';

export const ChipRecorderFeed = () => {
  const { snapshot, receivedAt } = useMeetingRecorder();
  const { status } = useModelStatus();
  useApplyTranscribeLanguage();

  useEffect(() => {
    useCallChipRecorderStore.setState((current) => ({
      snapshot,
      receivedAt,
      heard: heardMarkOf({ held: current.heard, snapshot }),
    }));
  }, [snapshot, receivedAt]);

  useEffect(() => {
    useCallChipRecorderStore.setState({ model: status });
  }, [status]);

  return null;
};
