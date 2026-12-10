import { useAppStore } from '../../../store';
import { useMergeUndoStore } from './mergeUndoStore';
import { undoMergeCallMeetings } from './undoMergeCallMeetings';

export const runUndoMerge = async (): Promise<boolean> => {
  const { outcome } = useMergeUndoStore.getState();
  if (outcome === null) {
    return false;
  }
  let current = outcome;
  const result = await undoMergeCallMeetings({
    outcome,
    onMoveUndone: () => {
      const undone = { ...outcome, isMoveUndone: true };
      if (useMergeUndoStore.getState().outcome === current) {
        useMergeUndoStore.setState({ outcome: undone });
      }
      current = undone;
    },
  });
  if (!result.isOk) {
    return false;
  }
  if (useMergeUndoStore.getState().outcome !== current) {
    return true;
  }
  useMergeUndoStore.setState({ outcome: null });
  useAppStore.getState().openDrawer({
    kind: 'calendar-meeting',
    sessionId: null,
    payload: { meetingId: result.value.sourceId, fromEventId: null },
  });
  return true;
};
