import type { MailAccountId } from '@goodboy/types';
import { mailTimeKeyOf } from './mailTimeKeyOf';
import type { MailInbox, MailMove, MailState } from './state';

type Params = {
  readonly state: Pick<MailState, 'mailInboxes' | 'mailMarks'>;
  readonly replacedId: MailAccountId;
  readonly accountId: MailAccountId;
};

export const mailMoveOf = ({ state, replacedId, accountId }: Params): MailMove => {
  const times = new Map<string, number>();
  for (const inbox of Object.values<MailInbox | undefined>(state.mailInboxes)) {
    for (const message of inbox?.list?.items ?? []) {
      const key = mailTimeKeyOf({ message });
      if (message.accountId === replacedId && key !== null) {
        times.set(key, Math.max(times.get(key) ?? message.at, message.at));
      }
    }
  }
  return { accountId, marks: state.mailMarks, times };
};
