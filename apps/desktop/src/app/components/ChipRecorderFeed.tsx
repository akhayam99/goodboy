import { useEffect } from 'react';
import { useCallChipRecorderStore } from '../../features/calendar/chip/callChipRecorderStore';
import { useMeetingRecorder } from '../../features/meeting-recorder/hooks/useMeetingRecorder';
import { useApplyTranscribeLanguage } from '../../features/transcribe/hooks/useApplyTranscribeLanguage';
import { useModelStatus } from '../../features/transcribe/hooks/useModelStatus';

export const ChipRecorderFeed = () => {
  const { snapshot, receivedAt } = useMeetingRecorder();
  const { status } = useModelStatus();
  useApplyTranscribeLanguage();

  useEffect(() => {
    useCallChipRecorderStore.setState({ snapshot, receivedAt });
  }, [snapshot, receivedAt]);

  useEffect(() => {
    useCallChipRecorderStore.setState({ model: status });
  }, [status]);

  return null;
};
