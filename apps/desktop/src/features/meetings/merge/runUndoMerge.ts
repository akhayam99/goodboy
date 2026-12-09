import { useAppStore } from '../../../store';
import { useMergeUndoStore } from './mergeUndoStore';
import { undoMergeCallMeetings } from './undoMergeCallMeetings';

export const runUndoMerge = async (): Promise<boolean> => {
  const { outcome } = useMergeUndoStore.getState();
  if (outcome === null) {
    return false;
  }
  const result = await undoMergeCallMeetings({ outcome });
  if (!result.isOk) {
    return false;
  }
  useMergeUndoStore.setState({ outcome: null });
  useAppStore.getState().openDrawer({
    kind: 'calendar-meeting',
    sessionId: null,
    payload: { meetingId: result.value.sourceId, fromEventId: null },
  });
  return true;
};
