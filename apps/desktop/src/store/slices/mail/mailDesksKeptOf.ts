import type { MailAccountId } from '@goodboy/types';
import type { MailState } from './state';

type Params = {
  readonly desks: MailState['mailDesks'];
  readonly accountId: MailAccountId;
};

export const mailDesksKeptOf = ({ desks, accountId }: Params): MailState['mailDesks'] =>
  Object.fromEntries(
    Object.entries(desks).filter(([, desk]) => desk?.accountIds.includes(accountId) !== true),
  );
