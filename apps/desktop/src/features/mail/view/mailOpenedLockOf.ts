import type { MailMessage } from '@goodboy/types';
import { mailLockOf } from '../rules/mailLockOf';
import type { MailLock } from '../rules/mailRuleTypes';

type Params = {
  readonly message: MailMessage;
  readonly texts: ReadonlyArray<string>;
};

export const mailOpenedLockOf = ({ message, texts }: Params): MailLock | null => {
  const locks = texts.map((text) => mailLockOf({ mail: { ...message, text } }));
  if (locks.includes('certain')) {
    return 'certain';
  }
  return locks.includes('possible') ? 'possible' : null;
};
