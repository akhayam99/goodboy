import { deleteMeetingIfIdle, listMeetingTextFacts } from '@goodboy/db/meetings';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { refreshMeetings } from './refreshMeetings';
import { removeMeetings } from './removeMeetings';

type Params = {
  readonly now: number;
};

export const deleteAllMeetingTranscripts = ({ get }: SliceDeps) => {
  return async ({ now }: Params): Promise<CommitResult<number>> => {
    const result = await commitAfterConfirm({
      get,
      failureTitle: "Couldn't delete the transcripts",
      target: {},
      step: async () => {
        const facts = await listMeetingTextFacts({ db: tauriDatabase });
        return removeMeetings({
          meetingIds: facts.filter((fact) => !fact.isLive).map((fact) => fact.meetingId),
          remove: ({ meetingId }) => deleteMeetingIfIdle({ db: tauriDatabase, meetingId }),
        });
      },
      commit: () => undefined,
    });
    await refreshMeetings({ get, now });
    return result;
  };
};
