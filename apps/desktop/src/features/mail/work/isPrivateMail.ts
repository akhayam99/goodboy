import type { MailMessage } from '@goodboy/types';
import { mailLockOf } from '../rules/mailLockOf';

type Params = { readonly message: MailMessage };

export const isPrivateMail = ({ message }: Params): boolean =>
  mailLockOf({ mail: message }) !== null;
