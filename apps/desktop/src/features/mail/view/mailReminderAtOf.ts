import { mailDayOf } from './mailDayOf';

type Params = {
  readonly due: string | null;
  readonly from: number;
};

const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
] as const;

const DAYS_BEFORE = 2;
const REMINDER_HOUR = 9;

type DueParams = {
  readonly due: string;
  readonly from: number;
};

const dueDayOf = ({ due, from }: DueParams): number | null => {
  const [first = '', second = ''] = due.toLowerCase().split(' ');
  const month = MONTHS.findIndex((entry) => entry === second);
  if (month === -1) {
    return mailDayOf({ word: first, from });
  }
  const written = new Date(from);
  const day = new Date(written.getFullYear(), month, Number(first));
  if (day.getTime() < from) {
    day.setFullYear(day.getFullYear() + 1);
  }
  return day.getTime();
};

export const mailReminderAtOf = ({ due, from }: Params): number | null => {
  const day = due === null ? null : dueDayOf({ due, from });
  if (day === null) {
    return null;
  }
  const reminder = new Date(day);
  reminder.setDate(reminder.getDate() - DAYS_BEFORE);
  reminder.setHours(REMINDER_HOUR, 0, 0, 0);
  return reminder.getTime();
};
