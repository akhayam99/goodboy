import { rekeyMeeting, type RekeyOutcome } from '@goodboy/db/meetings';
import type { Meeting, MeetingId } from '@goodboy/types';
import { tauriDatabase } from '../../shared/lib/db';
import { useAppStore } from '../../store';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../store/runtime/state-writes/commitAfterConfirm';

type Params = {
  readonly meetingId: MeetingId;
  readonly to: Pick<
    Meeting,
    'sourceId' | 'eventUid' | 'occurrenceDate' | 'titleSnapshot' | 'startAt' | 'endAt'
  >;
  readonly failureTitle: string;
};

const TAKEN_LINE = 'That event already has its own meeting.';

export const rekeyCallMeeting = ({
  meetingId,
  to,
  failureTitle,
}: Params): Promise<CommitResult<Extract<RekeyOutcome, { status: 'rekeyed' }>>> =>
  commitAfterConfirm({
    get: useAppStore.getState,
    failureTitle,
    target: {},
    step: async () => {
      const outcome = await rekeyMeeting({
        db: tauriDatabase,
        meetingId,
        to,
        now: Date.now(),
      });
      if (outcome.status === 'taken') {
        throw new Error(TAKEN_LINE);
      }
      if (outcome.status === 'missing') {
        throw new Error('This meeting is gone.');
      }
      return outcome;
    },
    commit: () => {
      void useAppStore.getState().loadMeetings();
      void useAppStore.getState().loadMeetingPage({ meetingId });
    },
  });
