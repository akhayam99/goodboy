import type { MailMessage } from '@goodboy/types';
import { mailKindOf } from '../rules/mailKindOf';

type Params = { readonly message: MailMessage };

export const isPrivateMail = ({ message }: Params): boolean =>
  mailKindOf({ mail: message }) === 'private';
