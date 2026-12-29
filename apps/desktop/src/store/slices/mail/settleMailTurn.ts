import { mailChatKeyOf } from '../../../features/mail/work/mailChatKeyOf';
import type { SliceDeps } from '../../slice-types';
import type { MailTurnParams } from './types';

export const settleMailTurn = ({ set, get }: SliceDeps) => {
  return ({ workspaceId, rowHash, turn }: MailTurnParams): boolean => {
    const key = mailChatKeyOf({ workspaceId, rowHash });
    const turns = get().mailChats[key] ?? [];
    if (!turns.some(({ id }) => id === turn.id)) {
      return false;
    }
    set((state) => ({
      mailChats: {
        ...state.mailChats,
        [key]: turns.map((item) => (item.id === turn.id ? turn : item)),
      },
    }));
    return true;
  };
};
