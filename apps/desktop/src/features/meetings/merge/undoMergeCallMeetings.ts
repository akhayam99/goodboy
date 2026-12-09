import {
  clearMeetingSpeaker,
  deleteMeetingIfNoCapture,
  ensureMeeting,
  nameMeetingSpeaker,
  setMeetingSpan,
} from '@goodboy/db/meetings';
import { brandId, type MeetingId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { useAppStore } from '../../../store';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../../store/runtime/state-writes/commitAfterConfirm';
import { meetingRecorderCommands } from '../../meeting-recorder/meetingRecorderCommands';
import type { MergeOutcome } from './mergeOutcome';

type Params = {
  readonly outcome: MergeOutcome;
};

export const undoMergeCallMeetings = ({
  outcome,
}: Params): Promise<CommitResult<{ readonly sourceId: MeetingId }>> => {
  const { receipt, source, target, sourceSpeakers, addedSpeakerKeys, isSourceRemoved } = outcome;
  const targetId = brandId<MeetingId>({ value: receipt.toMeetingId });
  return commitAfterConfirm({
    get: useAppStore.getState,
    failureTitle: "Couldn't undo the merge",
    target: {},
    step: async () => {
      if (isSourceRemoved) {
        await ensureMeeting({ db: tauriDatabase, meeting: source });
      }
      try {
        await meetingRecorderCommands.undoMove({ receipt });
      } catch (error) {
        if (isSourceRemoved) {
          await deleteMeetingIfNoCapture({ db: tauriDatabase, meetingId: source.id });
        }
        throw error;
      }
      for (const speakerKey of addedSpeakerKeys) {
        await clearMeetingSpeaker({ db: tauriDatabase, meetingId: targetId, speakerKey });
      }
      if (isSourceRemoved) {
        for (const speaker of sourceSpeakers) {
          await nameMeetingSpeaker({ db: tauriDatabase, speaker });
        }
      }
      await setMeetingSpan({
        db: tauriDatabase,
        meetingId: targetId,
        startAt: target.startAt,
        endAt: target.endAt,
        now: Date.now(),
      });
      return { sourceId: source.id };
    },
    commit: ({ sourceId }) => {
      void useAppStore.getState().loadMeetings();
      void useAppStore.getState().loadMeetingPage({ meetingId: sourceId });
    },
  });
};
