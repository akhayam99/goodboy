import type { MailMessage } from '@goodboy/types';
import { hostEventOf } from '../rules/hostEventOf';
import { isAutomaticMail } from '../rules/isAutomaticMail';
import { isSecretMail } from '../rules/isSecretMail';

type Params = {
  readonly message: MailMessage;
  readonly texts: ReadonlyArray<string>;
};

export const isClosedReading = ({ message, texts }: Params): boolean => {
  if (hostEventOf({ mail: message }) !== null) {
    return false;
  }
  const isAutomatic = isAutomaticMail({ mail: message });
  return texts.some((text) => isSecretMail({ mail: { ...message, text }, isAutomatic }));
};
