import { mailChatKeyOf } from '../../../features/mail/work/mailChatKeyOf';
import type { SliceDeps } from '../../slice-types';
import type { MailTurnParams } from './types';

const MAX_TURNS = 20;

export const beginMailTurn = ({ set, get }: SliceDeps) => {
  return ({ workspaceId, rowHash, turn }: MailTurnParams): boolean => {
    const key = mailChatKeyOf({ workspaceId, rowHash });
    const turns = get().mailChats[key] ?? [];
    if (turns.some(({ status }) => status === 'running')) {
      return false;
    }
    const kept = turns.filter(({ status }) => status === 'done');
    set((state) => ({
      mailChats: { ...state.mailChats, [key]: [...kept, turn].slice(-MAX_TURNS) },
    }));
    return true;
  };
};
