import type { MailMessage } from '@goodboy/types';
import { mailSubjectOf } from '../rules/mailSubjectOf';
import { MAIL_FACT_WORDS } from './MAIL_FACT_WORDS';
import { mailDayLabelOf } from './mailDayLabelOf';
import { mailDayOf } from './mailDayOf';
import type { MailFact } from './mailViewTypes';
import { mailWordingOf } from './mailWordingOf';

type Params = {
  readonly message: MailMessage;
  readonly now: number;
};

export const meetingFactOf = ({ message, now }: Params): MailFact | null => {
  const found = MAIL_FACT_WORDS.meetingTime.exec(mailWordingOf({ message }));
  if (found === null) {
    return null;
  }
  const [, said = '', hour = '', minute = ''] = found;
  const day = mailDayOf({ word: said, from: message.at });
  if (day === null) {
    return null;
  }
  const label = mailDayLabelOf({ day, now, weekday: 'short' });
  const subject = mailSubjectOf({ subject: message.subject });
  return {
    big: `${label.charAt(0).toUpperCase()}${label.slice(1)}, ${hour}:${minute}`,
    small:
      message.invite?.method === 'CANCEL'
        ? 'Cancelled'
        : message.subject.trim().slice(-subject.base.length),
    step: null,
  };
};
