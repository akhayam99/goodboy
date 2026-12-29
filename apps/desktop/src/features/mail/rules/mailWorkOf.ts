import { hostEventOf } from './hostEventOf';
import type {
  HostEventKind,
  MailContext,
  MailItem,
  MailKind,
  MailTurn,
  MailWork,
} from './mailRuleTypes';
import { MAIL_WORDS } from './mailWords';
import { ownTextOf } from './ownTextOf';

type MailsParams = { readonly mails: ReadonlyArray<MailItem>; readonly context: MailContext };

type LinkedParams = MailsParams & { readonly hasSession: boolean };

type Params = LinkedParams & {
  readonly kind: MailKind;
  readonly turn: MailTurn;
  readonly isLocked: boolean;
};

const HOST_WORK: ReadonlyMap<HostEventKind, MailWork> = new Map([
  ['review', 'review'],
  ['mention', 'openItem'],
  ['failed', 'cause'],
  ['security', 'fix'],
]);

const codeWorkOf = ({ mails, context, hasSession }: LinkedParams): MailWork => {
  const event = mails
    .map((mail) => hostEventOf({ mail }))
    .filter((found) => found !== null && found.kind !== 'update')
    .at(-1);
  if (event == null || !context.projects.includes(event.repo)) {
    return 'openMail';
  }
  if (hasSession && event.kind !== 'review') {
    return 'openSession';
  }
  return HOST_WORK.get(event.kind) ?? 'openItem';
};

const personWorkOf = ({ mails, context }: MailsParams): MailWork => {
  const text = mails
    .filter((mail) => !context.myAddresses.includes(mail.from.address))
    .map((mail) => ownTextOf({ text: mail.text }))
    .join('\n');
  if (MAIL_WORDS.noReply.test(text)) {
    return 'openMail';
  }
  const isAboutTime = MAIL_WORDS.time.test(`${mails[0]?.subject ?? ''}\n${text}`);
  return isAboutTime && MAIL_WORDS.clock.test(text) ? 'time' : 'reply';
};

export const mailWorkOf = ({
  kind,
  turn,
  mails,
  context,
  hasSession,
  isLocked,
}: Params): MailWork => {
  if (kind === 'private') {
    return 'openMail';
  }
  if (kind === 'meeting') {
    return 'calendar';
  }
  if (turn !== 'yours') {
    return 'none';
  }
  if (isLocked) {
    return 'openMail';
  }
  if (kind === 'money') {
    return 'list';
  }
  if (kind === 'code') {
    return codeWorkOf({ mails, context, hasSession });
  }
  if (kind === 'person') {
    return personWorkOf({ mails, context });
  }
  return MAIL_WORDS.alarm.test(mails.at(-1)?.subject ?? '') ? 'cause' : 'openMail';
};
