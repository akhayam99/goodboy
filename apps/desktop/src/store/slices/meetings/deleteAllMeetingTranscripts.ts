import { deleteMeetingIfIdle, listMeetingTextFacts } from '@goodboy/db/meetings';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { forgetMeetingUndo } from './forgetMeetingUndo';
import { refreshMeetings } from './refreshMeetings';

export const deleteAllMeetingTranscripts = ({ set, get }: SliceDeps) => {
  return async (): Promise<CommitResult<number>> => {
    const result = await commitAfterConfirm({
      get,
      failureTitle: "Couldn't delete the transcripts",
      target: {},
      step: async () => {
        for (const undo of Object.values(get().meetingUndos)) {
          if (undo !== undefined) {
            forgetMeetingUndo({ set, meetingId: undo.meetingId });
          }
        }
        const facts = await listMeetingTextFacts({ db: tauriDatabase });
        let removed = 0;
        for (const fact of facts.filter((entry) => !entry.isLive)) {
          if (await deleteMeetingIfIdle({ db: tauriDatabase, meetingId: fact.meetingId })) {
            removed += 1;
          }
        }
        return removed;
      },
      commit: () => undefined,
    });
    await refreshMeetings({ get });
    return result;
  };
};
