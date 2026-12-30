import type { MailMessage } from '@goodboy/types';
import { mailGroupOf } from '../rules/mailGroupOf';
import type { MailRow } from '../rules/mailRuleTypes';
import { mailRowHashOf } from './mailRowHashOf';

type Params = {
  readonly row: Pick<MailRow, 'key' | 'kind'>;
  readonly mails: ReadonlyArray<MailMessage>;
};

export const oldMailHashesOf = async ({ row, mails }: Params): Promise<ReadonlyArray<string>> => {
  const { key, kind } = row;
  if (kind !== 'notice' && kind !== 'money') {
    return [];
  }
  const keys = new Set(mails.map((mail) => mailGroupOf({ mail, kind }).key));
  keys.delete(key);
  return Promise.all([...keys].map((old) => mailRowHashOf({ key: old })));
};
