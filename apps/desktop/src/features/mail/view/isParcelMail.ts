import type { MailMessage } from '@goodboy/types';
import { MAIL_FACT_WORDS } from './MAIL_FACT_WORDS';
import { mailWordingOf } from './mailWordingOf';

type Params = { readonly message: MailMessage };

export const isParcelMail = ({ message }: Params): boolean =>
  MAIL_FACT_WORDS.parcel.test(message.subject) ||
  MAIL_FACT_WORDS.parcelText.test(mailWordingOf({ message }));
