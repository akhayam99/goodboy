import { mailChatKeyOf } from '../../../features/mail/work/mailChatKeyOf';
import { NO_MAIL_DESK } from '../../../features/mail/work/NO_MAIL_DESK';
import type { SliceDeps } from '../../slice-types';
import type { ChangeMailDeskParams } from './types';

export const changeMailDesk = ({ set }: Pick<SliceDeps, 'set'>) => {
  return ({ workspaceId, rowHash, change }: ChangeMailDeskParams): void =>
    set((state) => {
      const key = mailChatKeyOf({ workspaceId, rowHash });
      const { [key]: desk = NO_MAIL_DESK, ...others } = state.mailDesks;
      const changed = change({ desk });
      if (changed === null) {
        return state;
      }
      const next = { ...desk, ...changed };
      const isEmpty =
        next.question === '' &&
        next.draft === null &&
        next.session === null &&
        next.busy === null &&
        next.error === null;
      return { mailDesks: isEmpty ? others : { ...others, [key]: next } };
    });
};
