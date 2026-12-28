import type { MailMessage } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { mailLockOf } from '../rules/mailLockOf';
import { mailUidKeyOf } from '../view/mailUidKeyOf';

type Params = { readonly message: MailMessage };

export const isPrivateMail = ({ message }: Params): boolean =>
  useAppStore.getState().mailSealed[mailUidKeyOf({ message })] !== undefined ||
  mailLockOf({ mail: message }) !== null;
