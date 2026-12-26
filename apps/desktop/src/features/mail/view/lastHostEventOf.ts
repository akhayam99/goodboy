import type { MailMessage } from '@goodboy/types';
import { hostEventOf } from '../rules/hostEventOf';
import type { HostEvent } from '../rules/mailRuleTypes';

type Params = { readonly mails: ReadonlyArray<MailMessage> };

export const lastHostEventOf = ({ mails }: Params): HostEvent | null =>
  mails
    .map((mail) => hostEventOf({ mail }))
    .filter((event) => event !== null && event.kind !== 'update')
    .at(-1) ?? null;
