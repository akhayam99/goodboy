import type { IsoDateTime } from '@goodboy/types';
import { monthNumberOf, zonedTimeToIso, zonedToday } from './zonedTimeToIso';

const RESET_RE =
  /^(?:([A-Za-z]{3,9})\s+(\d{1,2})\s+at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\s*\(([^)]+)\)\s*$/i;

type ResetTextParams = {
  readonly text: string;
  readonly nowMs: number;
};

type CalendarDate = {
  readonly year: number;
  readonly month: number;
  readonly day: number;
};

type ExplicitDateParams = {
  readonly monthName: string;
  readonly dayText: string;
  readonly nowMs: number;
  readonly timeZone: string;
};

const explicitDate = ({
  monthName,
  dayText,
  nowMs,
  timeZone,
}: ExplicitDateParams): CalendarDate | null => {
  const month = monthNumberOf({ name: monthName });
  if (month === null) {
    return null;
  }
  const today = zonedToday({ nowMs, timeZone });
  const year = today?.year ?? new Date(nowMs).getUTCFullYear();
  return { year, month, day: Number(dayText) };
};

type TodayDateParams = {
  readonly nowMs: number;
  readonly timeZone: string;
};

const todayDate = ({ nowMs, timeZone }: TodayDateParams): CalendarDate | null =>
  zonedToday({ nowMs, timeZone });

export const claudeResetsAtOf = ({ text, nowMs }: ResetTextParams): IsoDateTime | null => {
  const match = RESET_RE.exec(text.trim());
  if (match === null) {
    return null;
  }
  const [, monthName, dayText, hourText, minuteText, meridiem, timeZoneMatch] = match;
  const hour12 = Number(hourText);
  if (!Number.isFinite(hour12) || hour12 < 1 || hour12 > 12) {
    return null;
  }
  const minute = minuteText === undefined ? 0 : Number(minuteText);
  const isPm = meridiem?.toLowerCase() === 'pm';
  const hour = (hour12 % 12) + (isPm ? 12 : 0);
  const timeZone = timeZoneMatch ?? 'UTC';

  const date =
    monthName !== undefined && dayText !== undefined
      ? explicitDate({ monthName, dayText, nowMs, timeZone })
      : todayDate({ nowMs, timeZone });
  if (date === null) {
    return null;
  }
  if (!Number.isFinite(date.day) || date.day < 1 || date.day > 31) {
    return null;
  }
  return zonedTimeToIso({ ...date, hour, minute, timeZone, nowMs });
};
