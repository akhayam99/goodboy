import { listMeetingSpeakers, readMeeting, setMeetingSpan } from '@goodboy/db/meetings';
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
      try {
        const now = Date.now();
        const addedSpeakerKeys = await carrySpeakerNames({ receipt, sourceSpeakers, now });
        await setMeetingSpan({
          db: tauriDatabase,
          meetingId: toMeetingId,
          startAt: Math.min(source.startAt, target.startAt),
          endAt: Math.max(source.endAt, target.endAt),
          now,
        });
        const isSourceRemoved = await removeEmptySource({ source });
        return { receipt, source, target, sourceSpeakers, addedSpeakerKeys, isSourceRemoved };
      } catch (error) {
        await meetingRecorderCommands.undoMove({ receipt });
        throw error;
      }
    },
    commit: () => {
      void useAppStore.getState().loadMeetings();
      void useAppStore.getState().loadMeetingPage({ meetingId: toMeetingId });
    },
  });
