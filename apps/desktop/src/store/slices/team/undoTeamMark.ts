import { undoTeamMarkPress } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { commitAfterConfirm } from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { announceTeamChanged } from './announceTeamChanged';
import { changeTeamFeed } from './changeTeamFeed';
import { readTeamKept } from './readTeamKept';
import { teamWrites } from './teamWrites';
import type { UndoTeamMarkParams } from './types';

export const undoTeamMark = ({ set, get }: SliceDeps) => {
  return ({ workspaceId, press }: UndoTeamMarkParams): Promise<boolean> =>
    teamWrites.queue.run({
      key: workspaceId,
      task: async () => {
        const result = await commitAfterConfirm({
          get,
          failureTitle: 'Could not save',
          target: { workspaceId },
          step: async () => {
            const isUndone = await undoTeamMarkPress({ db: tauriDatabase, press });
            return { isUndone, kept: await readTeamKept({ person: press.person }) };
          },
          commit: ({ kept }) => changeTeamFeed({ set, workspaceId, kept, now: Date.now() }),
        });
        if (!result.isOk || !result.value.isUndone) {
          return false;
        }
        announceTeamChanged();
        return true;
      },
    });
};
