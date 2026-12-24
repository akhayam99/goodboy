import type { MeetingId } from '@goodboy/types';
import { undoable } from '../../shared/utils/undoable';
import { useAppStore } from '../../store';
import { TRANSCRIPT_LINE_COPY } from './copy/transcriptLineCopy';

type Params = {
  readonly meetingId: MeetingId;
  readonly lineIds: ReadonlyArray<string>;
};

export const removeTranscriptLines = async ({ meetingId, lineIds }: Params): Promise<void> => {
  const result = await useAppStore.getState().removeMeetingLines({ meetingId, lineIds });
  if (!result.isOk || result.value === null) {
    return;
  }
  const removed = result.value;
  const count = removed.lines.length;
  undoable({
    message: count === 1 ? TRANSCRIPT_LINE_COPY.removedLine : `${count} lines removed`,
    conflictMessage: TRANSCRIPT_LINE_COPY.undoConflictLine,
    undo: () => useAppStore.getState().restoreMeetingLines({ removed }),
  });
};
