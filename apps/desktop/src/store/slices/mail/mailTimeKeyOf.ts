import type { MailMessage } from '@goodboy/types';

type Params = { readonly message: MailMessage };

const MADE_UP_ID = 'uid:';

export const mailTimeKeyOf = ({ message }: Params): string | null =>
  message.id.startsWith(MADE_UP_ID) ? null : `${message.box} ${message.id}`;
