import type { MailAccountId } from '@goodboy/types';
import { mailAccountFailureOf } from './mailAccountFailureOf';
import type { MailState } from './state';

type Params = {
  readonly inboxes: MailState['mailInboxes'];
  readonly accountId: MailAccountId;
};

export const isMailRefused = ({ inboxes, accountId }: Params): boolean =>
  mailAccountFailureOf({ inboxes, accountId })?.kind === 'sign_in_refused';
