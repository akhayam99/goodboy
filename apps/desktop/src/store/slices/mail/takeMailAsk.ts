import type { MailAsk } from '../../../features/mail/look/mailLookTypes';
import type { SliceDeps } from '../../slice-types';
import type { MailChatParams } from './types';

const ASK_LIVES_MS = 60_000;

export const takeMailAsk = ({ set, get }: SliceDeps) => {
  return ({ workspaceId, rowHash }: MailChatParams): MailAsk | null => {
    const ask = get().mailAsks[workspaceId];
    if (ask === undefined || ask.rowHash !== rowHash) {
      return null;
    }
    set((state) => {
      const { [workspaceId]: _taken, ...mailAsks } = state.mailAsks;
      return { mailAsks };
    });
    return Date.now() - ask.askedAt > ASK_LIVES_MS ? null : ask;
  };
};
