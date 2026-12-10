import {
  listMeetingSpeakers,
  moveMeetingReminders,
  readMeeting,
  setMeetingSpan,
} from '@goodboy/db/meetings';
import type { MeetingId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { useAppStore } from '../../../store';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../../store/runtime/state-writes/commitAfterConfirm';
import { meetingRecorderCommands } from '../../meeting-recorder/meetingRecorderCommands';
import { carrySpeakerNames } from './carrySpeakerNames';
import type { MergeOutcome } from './mergeOutcome';
import { removeEmptySource } from './removeEmptySource';
import { rollbackMerge } from './rollbackMerge';

type Params = {
  readonly fromMeetingId: MeetingId;
  readonly toMeetingId: MeetingId;
  readonly failureTitle: string;
};

export const mergeCallMeetings = ({
  fromMeetingId,
  toMeetingId,
  failureTitle,
}: Params): Promise<CommitResult<MergeOutcome>> =>
  commitAfterConfirm({
    get: useAppStore.getState,
    failureTitle,
    target: {},
    step: async () => {
      const source = await readMeeting({ db: tauriDatabase, meetingId: fromMeetingId });
      const target = await readMeeting({ db: tauriDatabase, meetingId: toMeetingId });
      if (source === null || target === null) {
        throw new Error('This meeting is gone.');
      }
      const sourceSpeakers = await listMeetingSpeakers({
        db: tauriDatabase,
        meetingId: fromMeetingId,
      });
      const receipt = await meetingRecorderCommands.moveCaptures({
        fromMeetingId,
        toMeetingId,
      });
      let addedSpeakerKeys: ReadonlyArray<string> = [];
      let movedReminderIds: ReadonlyArray<string> = [];
      try {
        const now = Date.now();
        addedSpeakerKeys = await carrySpeakerNames({ receipt, sourceSpeakers, now });
        movedReminderIds = await moveMeetingReminders({
          db: tauriDatabase,
          fromMeetingId,
          toMeetingId,
        });
        await setMeetingSpan({
          db: tauriDatabase,
          meetingId: toMeetingId,
          startAt: Math.min(source.startAt, target.startAt),
          endAt: Math.max(source.endAt, target.endAt),
          now,
        });
        const isSourceRemoved = await removeEmptySource({ source });
        return {
          receipt,
          source,
          target,
          sourceSpeakers,
          addedSpeakerKeys,
          movedReminderIds,
          isSourceRemoved,
          isMoveUndone: false,
        };
      } catch (error) {
        await rollbackMerge({ receipt, addedSpeakerKeys, movedReminderIds });
        throw error;
      }
    },
    commit: () => {
      void useAppStore.getState().loadMeetings();
      void useAppStore.getState().loadMeetingPage({ meetingId: toMeetingId });
    },
  });
