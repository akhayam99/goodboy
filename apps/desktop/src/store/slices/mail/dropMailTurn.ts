import { mailChatKeyOf } from '../../../features/mail/work/mailChatKeyOf';
import type { SliceDeps } from '../../slice-types';
import type { MailTurnParams } from './types';

export const dropMailTurn = ({ set }: Pick<SliceDeps, 'set'>) => {
  return ({ workspaceId, rowHash, turn }: MailTurnParams): void => {
    const key = mailChatKeyOf({ workspaceId, rowHash });
    set((state) => ({
      mailChats: {
        ...state.mailChats,
        [key]: (state.mailChats[key] ?? []).filter(({ id }) => id !== turn.id),
      },
    }));
  };
};
