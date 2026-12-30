import { markTeamThreadsSeen } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import type { SliceDeps } from '../../slice-types';
import { announceTeamChanged } from './announceTeamChanged';
import { changeTeamFeed } from './changeTeamFeed';
import { quietTeamCalls } from './quietTeamCalls';
import { readTeamKept } from './readTeamKept';
import { teamWrites } from './teamWrites';
import type { SeeTeamRowParams } from './types';

export const seeTeamRow = ({ set, get }: SliceDeps) => {
  return ({ workspaceId, channelId, threadTs, lastTs }: SeeTeamRowParams): Promise<void> =>
    teamWrites.queue.run({
      key: workspaceId,
      task: async () => {
        const person = get().teamFeeds[workspaceId]?.person;
        if (person === undefined) {
          return;
        }
        const now = Date.now();
        try {
          await markTeamThreadsSeen({
            db: tauriDatabase,
            person,
            threads: [{ channelId, threadTs, lastTs }],
            now,
          });
          const kept = await readTeamKept({ person });
          changeTeamFeed({ set, workspaceId, kept, now });
          announceTeamChanged();
          await quietTeamCalls({ get, workspaceId });
        } catch (error: unknown) {
          console.warn('saving what you read in Slack failed', error);
        }
      },
    });
};
