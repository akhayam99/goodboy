import type { MailMessage } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { readableMailsOf } from '../view/readableMailsOf';

type Params = { readonly mails: ReadonlyArray<MailMessage> };

export const mailThreadReadableOf = ({ mails }: Params): ReadonlyArray<MailMessage> =>
  readableMailsOf({ mails, sealed: useAppStore.getState().mailSealed });
