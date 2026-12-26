import { DEFAULT_DUE_HOUR } from './captureParseConstants';
import type { CaptureToken, ParsedCapture, Span, TextSpan } from './captureParseTypes';
import { REMIND_FILLERS } from './captureVocabulary';
import { cutSpans } from './cutSpans';
import { daysUntilDateOf } from './daysUntilDateOf';
import { dueAtOf } from './dueAtOf';
import { repeatDueOf } from './repeatDueOf';
import { scanCapture, type DayHit } from './scanCapture';
import { splitLinks } from './splitLinks';
import { splitNote } from './splitNote';

type Params = {
  readonly text: string;
  readonly now: number;
  readonly isReminder?: boolean;
};

type NowParams = {
  readonly now: number;
};

type SpansParams = {
  readonly tokens: ReadonlyArray<CaptureToken>;
  readonly spans: ReadonlyArray<Span | null>;
};

type TextSpansParams = SpansParams & {
  readonly text: string;
};

type DayParams = NowParams & {
  readonly day: DayHit | null;
  readonly hasClock: boolean;
};

const HAS_LETTER = /\p{L}/u;

const tomorrowAtDefault = ({ now }: NowParams): number => {
  const date = new Date(now);
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + 1,
    DEFAULT_DUE_HOUR,
    0,
  ).getTime();
};

const textSpansOf = ({ text, tokens, spans }: TextSpansParams): ReadonlyArray<TextSpan> => {
  const found: TextSpan[] = [];
  const read = spans.flatMap((span) =>
    span === null ? [] : [tokens.slice(span.start, span.start + span.length)],
  );
  for (const words of read) {
    let open: TextSpan | null = null;
    for (const { start, end } of words) {
      const isJoined: boolean = open !== null && !HAS_LETTER.test(text.slice(open.end, start));
      if (open !== null && !isJoined) {
        found.push(open);
      }
      open = { start: open === null || !isJoined ? start : open.start, end };
    }
    if (open !== null) {
      found.push(open);
    }
  }
  return found.sort((one, two) => one.start - two.start);
};

const firstKeptOf = ({ tokens, spans }: SpansParams): number => {
  const index = tokens.findIndex(
    (_, at) =>
      !spans.some((span) => span !== null && at >= span.start && at < span.start + span.length),
  );
  return index === -1 ? tokens.length : index;
};

const aheadDayOf = ({ day, hasClock, now }: DayParams): DayHit | null => {
  if (day === null) {
    return null;
  }
  const { value } = day;
  if (value.kind === 'date' && value.year !== null && daysUntilDateOf({ now, date: value }) < 0) {
    return null;
  }
  const isThisMorning = value.kind === 'offset' && value.days === 0 && value.part === 'morning';
  return isThisMorning && !hasClock && new Date(now).getHours() >= DEFAULT_DUE_HOUR ? null : day;
};

export const parseCapture = ({ text, now, isReminder = false }: Params): ParsedCapture => {
  const { isNote, start, tokens } = splitNote({ text });
  const { links, rest } = splitLinks({ tokens });
  const fullText = text.slice(start).trim();
  if (isNote) {
    return {
      kind: 'note',
      text: fullText,
      fullText,
      dueAt: null,
      hasDay: false,
      isDueMoved: false,
      isDueDefaulted: false,
      clockAmbiguity: null,
      spans: [],
      repeat: null,
      links,
    };
  }
  const found = scanCapture({ tokens: rest });
  const isSubDay = found.relative !== null && found.relative.value.unit !== 'days';
  const clock = isSubDay ? null : found.clock;
  const day = isSubDay ? null : aheadDayOf({ day: found.day, hasClock: clock !== null, now });
  const isLostClock = day === null && found.day !== null && !isSubDay;
  const single =
    isLostClock || found.hasTwoTimes
      ? null
      : dueAtOf({
          now,
          relative: found.relative?.value ?? null,
          day: day?.value ?? null,
          clock: clock?.value ?? null,
        });
  const isRepeated = found.repeat !== null && !isLostClock && !found.hasTwoTimes && !isSubDay;
  const repeat =
    found.repeat === null || !isRepeated
      ? null
      : repeatDueOf({
          mention: found.repeat.value,
          clock: clock?.value ?? null,
          startsAt: day === null ? null : (single?.dueAt ?? null),
          now,
        });
  const due =
    repeat === null ? single : { dueAt: repeat.dueAt, isMoved: false, ambiguity: repeat.ambiguity };
  const isDated = due !== null;
  const isAsked = found.remind !== null;
  const isDueDefaulted = !isDated && (isAsked || isReminder);
  const lit = isDated ? [found.relative, day, clock, repeat === null ? null : found.repeat] : [];
  const firstKept = firstKeptOf({ tokens: rest, spans: [found.remind, ...lit] });
  const filler =
    (isAsked || isReminder) && REMIND_FILLERS.has(rest[firstKept]?.key ?? '')
      ? { start: firstKept, length: 1 }
      : null;
  const kept = cutSpans({
    text,
    spans: textSpansOf({ text, tokens: rest, spans: [found.remind, filler, ...lit] }),
  });
  return {
    kind: isDated || isDueDefaulted ? 'reminder' : 'todo',
    text: kept === '' ? fullText : kept,
    fullText,
    dueAt: due?.dueAt ?? (isDueDefaulted ? tomorrowAtDefault({ now }) : null),
    hasDay: isDated && (day !== null || found.relative !== null || repeat !== null),
    isDueMoved: due?.isMoved ?? false,
    isDueDefaulted,
    clockAmbiguity: due?.ambiguity ?? null,
    spans: textSpansOf({ text, tokens: rest, spans: lit }),
    repeat: repeat?.pattern ?? null,
    links,
  };
};
