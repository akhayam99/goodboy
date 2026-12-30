import type { WorkspaceId } from '@goodboy/types';
import { mailCommands } from './mailCommands';
import { mailWatchQueue } from './mailWatchQueue';
import { reportMailWatch } from './reportMailWatch';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export const unwatchMail = ({ workspaceId }: Params): Promise<void> =>
  mailWatchQueue.run({
    key: 'watch',
    task: async () => {
      try {
        await mailCommands.watch({ accounts: [], isRestart: false });
      } catch (error) {
        await reportMailWatch({ error, workspaceId });
      }
    },
  });
