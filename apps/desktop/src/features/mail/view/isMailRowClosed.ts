import type { MailMessage } from '@goodboy/types';
import { mailOpenedOf } from './mailOpenedOf';

type Params = {
  readonly mails: ReadonlyArray<MailMessage>;
  readonly closedIds: ReadonlyArray<string>;
};

export const isMailRowClosed = ({ mails, closedIds }: Params): boolean =>
  [mailOpenedOf({ row: { mails } }), mails.at(-1)].some(
    (message) => message != null && closedIds.includes(message.id),
  );
