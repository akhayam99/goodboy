import type { Meeting } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { mergeCallMeetings } from './mergeCallMeetings';
import { useMergeUndoStore } from './mergeUndoStore';

type Params = {
  readonly from: Meeting;
  readonly into: Meeting;
};

export const runMerge = async ({ from, into }: Params): Promise<boolean> => {
  const result = await mergeCallMeetings({
    fromMeetingId: from.id,
    toMeetingId: into.id,
    failureTitle: "Couldn't merge the calls",
  });
  if (!result.isOk) {
    return false;
  }
  useMergeUndoStore.setState({ outcome: result.value });
  useAppStore.getState().openDrawer({
    kind: 'calendar-meeting',
    sessionId: null,
    payload: { meetingId: into.id, fromEventId: null },
  });
  return true;
};
