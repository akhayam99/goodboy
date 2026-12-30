import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { shownMailAccountsOf } from '../../store/slices/mail/shownMailAccountsOf';
import { mailCommands } from './mailCommands';
import { mailWatchQueue } from './mailWatchQueue';
import { refusedMailIdsOf } from './refusedMailIdsOf';
import { reportMailWatch } from './reportMailWatch';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly isRestart: boolean;
};

export const watchMail = ({ workspaceId, isRestart }: Params): Promise<void> =>
  mailWatchQueue.run({
    key: 'watch',
    task: async () => {
      try {
        const shown = await shownMailAccountsOf({ workspaceId });
        const inbox = useAppStore.getState().mailInboxes[workspaceId];
        const refused = new Set(refusedMailIdsOf({ inbox }));
        const accounts = shown.filter((account) => !refused.has(account.id));
        await mailCommands.watch({ accounts, isRestart });
      } catch (error) {
        await reportMailWatch({ error, workspaceId });
      }
    },
  });
