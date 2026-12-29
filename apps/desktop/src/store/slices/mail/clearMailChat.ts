import { mailChatKeyOf } from '../../../features/mail/work/mailChatKeyOf';
import type { SliceDeps } from '../../slice-types';
import type { MailChatParams } from './types';

export const clearMailChat = ({ set }: Pick<SliceDeps, 'set'>) => {
  return ({ workspaceId, rowHash }: MailChatParams): void => {
    const cleared = mailChatKeyOf({ workspaceId, rowHash });
    set((state) => ({
      mailChats: Object.fromEntries(
        Object.entries(state.mailChats).filter(([key]) => key !== cleared),
      ),
    }));
  };
};
