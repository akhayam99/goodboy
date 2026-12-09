import { listMeetingIdsWithFailedCapture } from '@goodboy/db/meetings';
import { tauriDatabase } from '../../../../shared/lib/db';
import { readMeetingList } from '../../../../store/slices/meetings/readMeetingList';
import { transcriptsToFinishOf, type TranscriptsToFinish } from '../../reads/transcriptsToFinishOf';
import { useHomeRead, type HomeRead } from '../useHomeRead';

type Params = {
  readonly limit: number;
};

export const useTranscriptsToFinish = ({ limit }: Params): HomeRead<TranscriptsToFinish> =>
  useHomeRead({
    failureTitle: "Couldn't read your meetings",
    coalesceKey: 'home-transcripts',
    reloadKey: String(limit),
    load: async () => {
      const [list, failed] = await Promise.all([
        readMeetingList(),
        listMeetingIdsWithFailedCapture({ db: tauriDatabase }),
      ]);
      return transcriptsToFinishOf({ states: list.states, failedIds: new Set(failed), limit });
    },
  });
