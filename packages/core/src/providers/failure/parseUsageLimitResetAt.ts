import { claudeResetsAtOf } from '../limits/claudeResetsAtOf';
import { monthNumberOf } from '../limits/zonedTimeToIso';

type Params = {
  readonly message: string;
  readonly nowMs?: number;
};

type TextParams = {
  readonly message: string;
  readonly nowMs: number;
};

type HourParams = {
  readonly hourText: string | undefined;
  readonly minuteText: string | undefined;
  readonly meridiem: string | undefined;
};

type Clock = {
  readonly hour: number;
  readonly minute: number;
};

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const NEXT_DAY_PROBES_MS: ReadonlyArray<number> = [22 * HOUR_MS, 26 * HOUR_MS];
const STARTS_WITH_MONTH = /^\s*[a-z]/i;

const CLOCK_PATTERNS = [
  /try again at\s+(\d{1,2}):(\d{2})\s*(am|pm)?/i,
  /\bat\s+(\d{1,2}):(\d{2})\s*(am|pm)?/i,
];

const DATED_PATTERN =
  /try again at\s+([a-z]{3,9})\s+(\d{1,2})(?:st|nd|rd|th)?,\s+(\d{4})\s+(\d{1,2}):(\d{2})\s*(am|pm)?/i;

const ZONED_PATTERN = /\bresets\s+([^()\n]{1,40}\([^()\n]{1,40}\))/i;

const LOCAL_PATTERN =
  /\bresets\s+(?:(sun|mon|tue|wed|thu|fri|sat)\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i;

const NAMED_ZONE = /^\s*(?:\(|(?:UTC|GMT|[ACEMP][SD]?T|CEST|BST|JST|IST)\b)/;

const WEEKDAYS: ReadonlyArray<string> = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

const DAYS_PER_WEEK = 7;

const SPAN_PATTERN =
  /\breset in\s+(?:(\d{1,3})\s+days?)?\s*(?:(\d{1,3})\s+hours?)?\s*(?:(\d{1,3})\s+minutes?)?/i;

const resetClockOf = ({ hourText, minuteText, meridiem }: HourParams): Clock | null => {
  const rawHour = Number(hourText);
  const minute = Number(minuteText);
  if (Number.isNaN(rawHour) || Number.isNaN(minute) || minute > 59) {
    return null;
  }
  if (meridiem !== undefined && (rawHour < 1 || rawHour > 12)) {
    return null;
  }
  const isAfternoon = meridiem?.toLowerCase() === 'pm';
  const hour = meridiem === undefined ? rawHour : (rawHour % 12) + (isAfternoon ? 12 : 0);
  return hour > 23 ? null : { hour, minute };
};

const datedResetOf = ({ message }: TextParams): number | null => {
  const match = DATED_PATTERN.exec(message);
  const month = match?.[1] === undefined ? null : monthNumberOf({ name: match[1] });
  const clock = resetClockOf({
    hourText: match?.[4],
    minuteText: match?.[5],
    meridiem: match?.[6],
  });
  if (match === null || month === null || clock === null) {
    return null;
  }
  const at = new Date(Number(match[3]), month - 1, Number(match[2]), clock.hour, clock.minute);
  return at.getTime();
};

const zonedResetOf = ({ message, nowMs }: TextParams): number | null => {
  const text = ZONED_PATTERN.exec(message)?.[1];
  const iso = text === undefined ? null : claudeResetsAtOf({ text, nowMs });
  if (text === undefined || iso === null) {
    return null;
  }
  const at = Date.parse(iso);
  if (at > nowMs) {
    return at;
  }
  if (STARTS_WITH_MONTH.test(text)) {
    return at + DAY_MS;
  }
  const nextDay = NEXT_DAY_PROBES_MS.map((probeMs) =>
    Date.parse(claudeResetsAtOf({ text, nowMs: at + probeMs }) ?? iso),
  ).find((candidate) => candidate > nowMs);
  return nextDay ?? at + DAY_MS;
};

const localResetOf = ({ message, nowMs }: TextParams): number | null => {
  const match = LOCAL_PATTERN.exec(message);
  const clock = resetClockOf({
    hourText: match?.[2],
    minuteText: match?.[3] ?? '0',
    meridiem: match?.[4],
  });
  if (match === null || clock === null) {
    return null;
  }
  if (NAMED_ZONE.test(message.slice(match.index + match[0].length))) {
    return null;
  }
  const weekday = match[1] === undefined ? null : WEEKDAYS.indexOf(match[1].toLowerCase());
  const candidate = new Date(nowMs);
  candidate.setHours(clock.hour, clock.minute, 0, 0);
  if (weekday !== null) {
    const daysAhead = (weekday - candidate.getDay() + DAYS_PER_WEEK) % DAYS_PER_WEEK;
    candidate.setDate(candidate.getDate() + daysAhead);
  }
  if (candidate.getTime() <= nowMs) {
    candidate.setDate(candidate.getDate() + (weekday === null ? 1 : DAYS_PER_WEEK));
  }
  return candidate.getTime();
};

const spanResetOf = ({ message, nowMs }: TextParams): number | null => {
  const match = SPAN_PATTERN.exec(message);
  const minutes =
    Number(match?.[1] ?? 0) * 24 * 60 + Number(match?.[2] ?? 0) * 60 + Number(match?.[3] ?? 0);
  return minutes === 0 ? null : nowMs + minutes * 60 * 1000;
};

const clockResetOf = ({ message, nowMs }: TextParams): number | null => {
  const match = CLOCK_PATTERNS.map((pattern) => pattern.exec(message)).find(
    (found) => found !== null,
  );
  const clock = resetClockOf({
    hourText: match?.[1],
    minuteText: match?.[2],
    meridiem: match?.[3],
  });
  if (match == null || clock === null) {
    return null;
  }
  const candidate = new Date(nowMs);
  candidate.setHours(clock.hour, clock.minute, 0, 0);
  if (candidate.getTime() <= nowMs) {
    candidate.setDate(candidate.getDate() + 1);
  }
  return candidate.getTime();
};

export const parseUsageLimitResetAt = ({ message, nowMs = Date.now() }: Params): number | null =>
  datedResetOf({ message, nowMs }) ??
  zonedResetOf({ message, nowMs }) ??
  localResetOf({ message, nowMs }) ??
  spanResetOf({ message, nowMs }) ??
  clockResetOf({ message, nowMs });
