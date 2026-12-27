import type {
  CaptureToken,
  Clock,
  DayMatch,
  Matched,
  Relative,
  RepeatMention,
  Span,
} from './captureParseTypes';
import {
  EVERY_WORDS,
  HAPPENED_AFTER_TODAY,
  JOINING_WORDS,
  NOT_A_WAIT_AFTER,
  NOT_AN_HOUR_AFTER,
  NOT_AN_HOUR_BEFORE,
  NOT_MEANT_AFTER,
  NUMBER_WORDS,
  PAST_WORDS,
  RANGE_WORDS,
  RELATIVE_LEADS,
  REMIND_PHRASES,
  SUBJECT_VERBS,
  TIME_UNITS,
} from './captureVocabulary';
import { isMeantAt } from './isMeantAt';
import { isPhraseAt } from './isPhraseAt';
import { matchClock } from './matchClock';
import { matchDay } from './matchDay';
import { matchRepeat } from './matchRepeat';
import { matchRelative } from './matchRelative';

type Params = {
  readonly tokens: ReadonlyArray<CaptureToken>;
};

type Hit<Value> = Span & {
  readonly value: Value;
};

export type DayHit = Hit<DayMatch>;

type Scan = {
  readonly relative: Hit<Relative> | null;
  readonly day: DayHit | null;
  readonly clock: Hit<Clock> | null;
  readonly remind: Span | null;
  readonly repeat: Hit<RepeatMention> | null;
  readonly hasTwoTimes: boolean;
};

type TokensParams = {
  readonly tokens: ReadonlyArray<CaptureToken>;
};

type FoundParams<Value> = TokensParams & {
  readonly index: number;
  readonly found: Matched<Value>;
};

type WordParams = TokensParams & {
  readonly index: number;
};

type EndParams = TokensParams & {
  readonly end: number;
};

type TakenParams = {
  readonly index: number;
  readonly spans: ReadonlyArray<Span>;
};

type ClockParams = TokensParams & {
  readonly spans: ReadonlyArray<Span>;
  readonly day: Span | null;
};

const BARE_HOUR = /^\d{1,2}$/;
const SURE_LEADS: ReadonlySet<string> = new Set(['tra', 'fra']);

const takenUntilOf = ({ index, spans }: TakenParams): number | null => {
  const span = spans.find(
    (candidate) => index >= candidate.start && index < candidate.start + candidate.length,
  );
  return span === undefined ? null : span.start + span.length;
};

const remindOf = ({ tokens }: TokensParams): Span | null => {
  for (let index = 0; index < tokens.length; index += 1) {
    const words = REMIND_PHRASES.find((phrase) => isPhraseAt({ tokens, index, words: phrase }));
    if (words !== undefined) {
      return { start: index, length: words.length };
    }
  }
  return null;
};

const isOtherRepeatAt = ({ tokens, index }: WordParams): boolean => {
  if (!EVERY_WORDS.has(tokens[index]?.key ?? '')) {
    return false;
  }
  const next = tokens[index + 1]?.key ?? '';
  const isCounted = NUMBER_WORDS.has(next) || BARE_HOUR.test(next);
  return TIME_UNITS.has(tokens[index + (isCounted ? 2 : 1)]?.key ?? '');
};

const repeatHitOf = ({ tokens }: TokensParams): Hit<RepeatMention> | null => {
  for (let index = 0; index < tokens.length; index += 1) {
    const found = matchRepeat({ tokens, index });
    if (found !== null) {
      return { start: index, length: found.length, value: found.value };
    }
  }
  return null;
};

const isDayMeant = ({ tokens, index, found }: FoundParams<DayMatch>): boolean => {
  const end = index + found.length;
  const before = tokens[index - 1];
  const next = tokens[end]?.key ?? '';
  const { value } = found;
  if (before !== undefined && !before.hasStop && NOT_MEANT_AFTER.has(before.key)) {
    return false;
  }
  if (PAST_WORDS.has(next)) {
    return false;
  }
  const isSubject = SUBJECT_VERBS.has(next) || tokens[end]?.text.toLowerCase() === 'è';
  if (isSubject && tokens[end - 1]?.hasStop !== true) {
    return false;
  }
  const isToday = value.kind === 'offset' && value.days === 0;
  if (isToday && tokens[end - 1]?.hasStop !== true && HAPPENED_AFTER_TODAY.has(next)) {
    return false;
  }
  return true;
};

const isJoinedToAnother = ({ tokens, end }: EndParams): boolean =>
  JOINING_WORDS.has(tokens[end]?.key ?? '') &&
  (matchDay({ tokens, index: end + 1 }) !== null ||
    matchClock({ tokens, index: end + 1 }) !== null);

const isAnotherHourAt = ({ tokens, end }: EndParams): boolean =>
  isJoinedToAnother({ tokens, end }) ||
  matchClock({ tokens, index: end }) !== null ||
  (JOINING_WORDS.has(tokens[end]?.key ?? '') && BARE_HOUR.test(tokens[end + 1]?.key ?? ''));

const isWaitMeant = ({ tokens, index, found }: FoundParams<Relative>): boolean => {
  if (NOT_A_WAIT_AFTER.has(tokens[index - 1]?.key ?? '')) {
    return false;
  }
  return (
    SURE_LEADS.has(tokens[index]?.key ?? '') ||
    isMeantAt({ tokens, span: { start: index, length: found.length }, beside: [] })
  );
};

const clockHitOf = ({ tokens, spans, day }: ClockParams): Hit<Clock> | null => {
  let index = 0;
  while (index < tokens.length) {
    const taken = takenUntilOf({ index, spans });
    if (taken !== null) {
      index = taken;
      continue;
    }
    const found = matchClock({ tokens, index });
    if (found === null) {
      index += 1;
      continue;
    }
    const span = { start: index, length: found.length };
    const end = index + found.length;
    const beside = [...spans, ...(day === null ? [] : [day])];
    const isBesideDay = day !== null && (day.start === end || day.start + day.length === index);
    const before = tokens[index - 1]?.key ?? '';
    const isBlocked =
      NOT_AN_HOUR_AFTER.has(before) ||
      RANGE_WORDS.has(tokens[index - 2]?.key ?? '') ||
      NOT_AN_HOUR_BEFORE.has(tokens[end]?.key ?? '') ||
      (NOT_MEANT_AFTER.has(before) && !isBesideDay) ||
      takenUntilOf({ index: end - 1, spans }) !== null;
    const isMeant = found.isWeak
      ? isBesideDay || found.isSure
      : found.isSure || isMeantAt({ tokens, span, beside });
    if (!isBlocked && isMeant) {
      return { ...span, value: found.value };
    }
    index = end;
  }
  return null;
};

export const scanCapture = ({ tokens }: Params): Scan => {
  const remind = remindOf({ tokens });
  const repeat = repeatHitOf({ tokens });
  const reserved = [...(remind === null ? [] : [remind]), ...(repeat === null ? [] : [repeat])];
  const rest = remind === null ? 0 : remind.start + remind.length;
  let relative: Scan['relative'] = null;
  let day: Scan['day'] = null;
  let hasTwoTimes = false;
  let index = 0;
  while (index < tokens.length && (relative === null || day === null)) {
    const taken = takenUntilOf({ index, spans: reserved });
    if (taken !== null) {
      index = taken;
      continue;
    }
    const wait: Matched<Relative> | null =
      relative === null && RELATIVE_LEADS.has(tokens[index]?.key ?? '')
        ? matchRelative({ tokens, index })
        : null;
    if (wait !== null) {
      if (index === rest || isWaitMeant({ tokens, index, found: wait })) {
        relative = { start: index, length: wait.length, value: wait.value };
      }
      index += wait.length;
      continue;
    }
    const found: Matched<DayMatch> | null = day === null ? matchDay({ tokens, index }) : null;
    if (found !== null) {
      hasTwoTimes = hasTwoTimes || isJoinedToAnother({ tokens, end: index + found.length });
      if (isDayMeant({ tokens, index, found })) {
        day = {
          start: index,
          length: found.length,
          value: found.value,
        };
      }
      index += found.length;
      continue;
    }
    index += 1;
  }
  const spans = [
    ...reserved,
    ...(relative === null ? [] : [relative]),
    ...(day === null ? [] : [day]),
  ];
  const clock = clockHitOf({ tokens, spans, day: day ?? repeat });
  const isTwoHours = clock !== null && isAnotherHourAt({ tokens, end: clock.start + clock.length });
  const isTwoRepeats =
    repeat !== null && isJoinedToAnother({ tokens, end: repeat.start + repeat.length });
  const hasOtherRepeat =
    repeat === null && tokens.some((_, at) => isOtherRepeatAt({ tokens, index: at }));
  return {
    relative,
    day,
    clock,
    remind,
    repeat,
    hasTwoTimes: hasTwoTimes || isTwoHours || isTwoRepeats || hasOtherRepeat,
  };
};
