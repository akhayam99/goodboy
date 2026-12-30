import { refreshMail } from '../../mail/refreshMail';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

const NO_WORKSPACE = 'Open a workspace first.';

export const MAIL_REFRESH: AnyVoiceCommand = commandFromStoreWrite<Record<string, never>>({
  command: {
    id: 'mail.refresh',
    area: 'mail',
    page: { place: 'mail' },
    args: {},
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ['aggiorna la posta', 'aggiorna le mail'],
      en: ['refresh my mail', 'refresh the mail'],
      es: ['actualiza el correo'],
      fr: ['actualise mes mails'],
      de: ['aktualisier meine Mails'],
    },
    pre: ({ state }) => {
      const { currentWorkspaceId: workspaceId, mailAccounts, mailWorkspaceAccounts } = state;
      if (workspaceId === null) {
        return { reason: NO_WORKSPACE };
      }
      const hasMailbox = mailWorkspaceAccounts.some((row) => row.workspaceId === workspaceId);
      return mailAccounts !== null && !hasMailbox
        ? { reason: 'This workspace shows no mailbox. Add one on the Mail page.' }
        : null;
    },
    describe: () => 'Refresh the mail',
    run: async ({ env }) => {
      const { currentWorkspaceId: workspaceId } = env.getState();
      if (workspaceId === null) {
        return { isOk: false, reason: NO_WORKSPACE };
      }
      refreshMail({ workspaceId });
      return { isOk: true, touched: [{ kind: 'place', id: 'mail' }] };
    },
  },
});
