import type { MeetingRecorderSnapshot } from '@goodboy/types';
import { applyChipInput } from './applyChipInput';
import { useCallChipTranscribeStore } from './callChipTranscribeStore';

type Params = {
  readonly snapshot: MeetingRecorderSnapshot | null;
  readonly now: number;
};

export const settlePendingStart = ({ snapshot, now }: Params): void => {
  const { pendingStart } = useCallChipTranscribeStore.getState();
  if (pendingStart === null || snapshot === null) {
    return;
  }
  if (snapshot.state !== 'recording' || snapshot.meetingKey !== pendingStart.meetingKey) {
    return;
  }
  useCallChipTranscribeStore.setState({ pendingStart: null });
  applyChipInput({ input: { kind: 'accepted', call: pendingStart.call }, now });
};
