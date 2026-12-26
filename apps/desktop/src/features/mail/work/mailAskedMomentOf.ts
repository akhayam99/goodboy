import type { MailMessage } from '@goodboy/types';
import { mailDayOf } from '../view/mailDayOf';
import { mailWordingOf } from '../view/mailWordingOf';
import { mailAskedDaysOf } from './mailAskedDaysOf';
import { mailAskedTimesOf } from './mailAskedTimesOf';

type Params = { readonly message: MailMessage };

type ClockParams = {
  readonly day: number;
  readonly minutes: number;
};

export type MailAskedMoment = {
  readonly from: number;
  readonly end: number | null;
};

const momentAt = ({ day, minutes }: ClockParams): number => {
  const at = new Date(day);
  at.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return at.getTime();
};

export const mailAskedMomentOf = ({ message }: Params): MailAskedMoment | null => {
  const words = mailWordingOf({ message });
  const asked = mailAskedDaysOf({ words, sentAt: message.at });
  const clock = mailAskedTimesOf({ words });
  const [time] = clock.times;
  if (asked.isUnsure || clock.isUnsure || clock.times.length !== 1 || time === undefined) {
    return null;
  }
  if (asked.days.length > 1) {
    return null;
  }
  const spoken = asked.weekdays.flatMap((word) => {
    const day = mailDayOf({ word, from: message.at });
    return day === null ? [] : [day];
  });
  const [dated] = asked.days;
  if (dated !== undefined) {
    const isAgreeing = spoken.every((day) => new Date(day).getDay() === new Date(dated).getDay());
    return isAgreeing
      ? {
          from: momentAt({ day: dated, minutes: time.minutes }),
          end: time.endMinutes === null ? null : momentAt({ day: dated, minutes: time.endMinutes }),
        }
      : null;
  }
  const [first, ...others] = [...new Set(spoken)];
  if (first === undefined || others.length > 0) {
    return null;
  }
  const day = new Date(first);
  const isAlreadyPast =
    momentAt({ day: first, minutes: time.minutes }) <= message.at &&
    !asked.weekdays.includes('today') &&
    !asked.weekdays.includes('oggi');
  if (isAlreadyPast) {
    day.setDate(day.getDate() + 7);
  }
  return {
    from: momentAt({ day: day.getTime(), minutes: time.minutes }),
    end:
      time.endMinutes === null ? null : momentAt({ day: day.getTime(), minutes: time.endMinutes }),
  };
};
