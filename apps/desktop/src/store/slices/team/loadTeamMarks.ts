import type { SliceDeps } from '../../slice-types';
import { changeTeamFeed } from './changeTeamFeed';
import { quietTeamCalls } from './quietTeamCalls';
import { readTeamKept } from './readTeamKept';
import { teamWrites } from './teamWrites';
import type { TeamWorkspaceParams } from './types';

export const loadTeamMarks = ({ set, get }: SliceDeps) => {
  return ({ workspaceId }: TeamWorkspaceParams): Promise<void> =>
    teamWrites.queue.run({
      key: workspaceId,
      task: async () => {
        const person = get().teamFeeds[workspaceId]?.person;
        if (person === undefined) {
          return;
        }
        const kept = await readTeamKept({ person });
        changeTeamFeed({ set, workspaceId, kept, now: Date.now() });
        await quietTeamCalls({ get, workspaceId });
      },
    });
};
