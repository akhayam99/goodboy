import type { MailMessage } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { mailKindOf } from '../rules/mailKindOf';
import { mailUidKeyOf } from '../view/mailUidKeyOf';

type Params = { readonly message: MailMessage };

export const isPrivateMail = ({ message }: Params): boolean =>
  useAppStore.getState().mailSealed[mailUidKeyOf({ message })] === true ||
  mailKindOf({ mail: message }) === 'private';
