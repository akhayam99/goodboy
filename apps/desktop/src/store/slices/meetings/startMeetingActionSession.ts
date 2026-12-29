import type { MeetingId, Session, WorkspaceId } from '@goodboy/types';
import { readMeeting } from '@goodboy/db/meetings';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { MEETING_DELETED_LINE } from './meetingsErrors';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly meetingId: MeetingId;
  readonly line: string;
};

export const startMeetingActionSession = ({ get }: SliceDeps) => {
  return async ({ workspaceId, meetingId, line }: Params): Promise<CommitResult<Session>> =>
    commitAfterConfirm({
      get,
      failureTitle: "Couldn't create the session",
      target: { workspaceId },
      step: async () => {
        if ((await readMeeting({ db: tauriDatabase, meetingId })) === null) {
          throw new Error(MEETING_DELETED_LINE);
        }
        const { session } = await get().createSession({
          workspaceId,
          goal: line.trim(),
          outsideTexts: [{ source: 'a meeting', text: line }],
          autoRun: false,
        });
        return session;
      },
      commit: () => undefined,
    });
};
