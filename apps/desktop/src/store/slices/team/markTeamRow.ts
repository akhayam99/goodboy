import { pressTeamMark } from '@goodboy/db';
import type { TeamMarkPress } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { announceTeamChanged } from './announceTeamChanged';
import { changeTeamFeed } from './changeTeamFeed';
import { quietTeamCalls } from './quietTeamCalls';
import { readTeamKept } from './readTeamKept';
import { teamWrites } from './teamWrites';
import type { MarkTeamRowParams } from './types';

export const markTeamRow = ({ set, get }: SliceDeps) => {
  return (params: MarkTeamRowParams): Promise<CommitResult<TeamMarkPress>> => {
    const { workspaceId, channelId, threadTs, kind, lastTs } = params;
    const until = params.kind === 'later' ? params.until : null;
    return teamWrites.queue.run({
      key: workspaceId,
      task: async (): Promise<CommitResult<TeamMarkPress>> => {
        const person = get().teamFeeds[workspaceId]?.person;
        if (person === undefined) {
          return { isOk: false, error: new Error('Slack was not read yet') };
        }
        const now = Date.now();
        const thread = { person, channelId, threadTs };
        const result = await commitAfterConfirm({
          get,
          failureTitle: 'Could not save',
          target: { workspaceId },
          step: async () => {
            const press = await pressTeamMark({
              db: tauriDatabase,
              ...thread,
              kind,
              lastTs,
              until,
              now,
            });
            return { press, kept: await readTeamKept({ person }) };
          },
          commit: ({ kept }) => changeTeamFeed({ set, workspaceId, kept, now }),
        });
        if (!result.isOk) {
          return result;
        }
        announceTeamChanged();
        await quietTeamCalls({ get, workspaceId });
        return { isOk: true, value: result.value.press };
      },
    });
  };
};
