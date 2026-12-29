import type { MailAccountId } from '@goodboy/types';
import type { MailState } from './state';

type Params = {
  readonly chats: MailState['mailChats'];
  readonly accountId: MailAccountId;
};

export const mailChatsKeptOf = ({ chats, accountId }: Params): MailState['mailChats'] =>
  Object.fromEntries(
    Object.entries(chats).filter(
      ([, turns = []]) => !turns.some(({ accountIds }) => accountIds.includes(accountId)),
    ),
  );
