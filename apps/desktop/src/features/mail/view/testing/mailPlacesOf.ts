import type { MailMessage } from '@goodboy/types';
import type { MailContext } from '../../rules/mailRuleTypes';
import { MAIL_CONTEXT } from '../../rules/testing/MAIL_CONTEXT';
import { imitatedMailsOf } from '../imitatedMailsOf';
import { mailBoardOf } from '../mailBoardOf';
import type { MailEntry } from '../mailEntryTypes';
import { mailGroupsOf } from '../mailGroupsOf';
import { mailViewOf } from '../mailViewOf';
import { MAIL_NOW } from './mailMessageOf';

type Params = {
  readonly messages: ReadonlyArray<MailMessage>;
  readonly context?: MailContext;
};

export type MailPlace = {
  readonly group: string;
  readonly entry: MailEntry;
};

export const mailPlacesOf = async ({
  messages,
  context = MAIL_CONTEXT,
}: Params): Promise<ReadonlyArray<MailPlace>> => {
  const view = await mailViewOf({
    messages,
    context,
    marks: [],
    hides: [],
    now: MAIL_NOW,
    imitated: imitatedMailsOf({ messages }),
  });
  const board = mailBoardOf({ view, hides: [], search: '', now: MAIL_NOW });
  return mailGroupsOf({ board }).flatMap(({ label, entries }) =>
    entries.map((entry) => ({ group: label, entry })),
  );
};
