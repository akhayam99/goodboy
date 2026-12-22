import { DEFAULT_DUE_HOUR } from './captureParseConstants';
import type { CaptureKind, CaptureToken, ParsedCapture, Span } from './captureParseTypes';
import { REMIND_FILLERS } from './captureVocabulary';
import { dueAtOf } from './dueAtOf';
import { scanCapture } from './scanCapture';
import { splitLinks } from './splitLinks';
import { splitNote } from './splitNote';
import { tokenizeCapture } from './tokenizeCapture';

type Params = {
  readonly text: string;
  readonly now: number;
  readonly isReminder?: boolean;
};

type JoinParams = {
  readonly tokens: ReadonlyArray<CaptureToken>;
};

type LeftParams = JoinParams & {
  readonly spans: ReadonlyArray<Span>;
  readonly isRemind: boolean;
};

type NowParams = {
  readonly now: number;
};

const joinedOf = ({ tokens }: JoinParams): string => tokens.map((token) => token.text).join(' ');

const leftOf = ({ tokens, spans, isRemind }: LeftParams): string => {
  const kept = tokens.filter(
    (_, index) => !spans.some((span) => index >= span.start && index < span.start + span.length),
  );
  const isFiller = isRemind && REMIND_FILLERS.has(kept[0]?.key ?? '');
  return joinedOf({ tokens: isFiller ? kept.slice(1) : kept });
};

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

export const parseCapture = ({ text, now, isReminder = false }: Params): ParsedCapture => {
  const { isNote, body } = splitNote({ tokens: tokenizeCapture({ text }) });
  const { links, rest } = splitLinks({ tokens: body });
  const restText = joinedOf({ tokens: rest });
  const fallbackText = restText === '' ? joinedOf({ tokens: body }) : restText;
  if (isNote) {
    return {
      kind: 'note',
      text: fallbackText,
      fullText: fallbackText,
      dueAt: null,
      isDueMoved: false,
      isDueDefaulted: false,
      clockAmbiguity: null,
      struck: [],
      links,
    };
  }
  const found = scanCapture({ tokens: rest });
  const isSubDay = found.relative !== null && found.relative.value.unit !== 'days';
  const due = dueAtOf({
    now,
    relative: found.relative?.value ?? null,
    day: isSubDay ? null : (found.day?.value ?? null),
    clock: isSubDay ? null : (found.clock?.value ?? null),
  });
  const spans = [found.remind, found.relative, ...(isSubDay ? [] : [found.day, found.clock])]
    .filter((span): span is Span => span !== null)
    .sort((first, second) => first.start - second.start);
  const kind: CaptureKind = due !== null || found.remind !== null ? 'reminder' : 'todo';
  const isDueDefaulted = due === null && kind === 'reminder';
  const left = leftOf({ tokens: rest, spans, isRemind: isReminder || found.remind !== null });
  return {
    kind,
    text: left === '' ? fallbackText : left,
    fullText: fallbackText,
    dueAt: due?.dueAt ?? (isDueDefaulted ? tomorrowAtDefault({ now }) : null),
    isDueMoved: due?.isMoved ?? false,
    isDueDefaulted,
    clockAmbiguity: due?.ambiguity ?? null,
    struck: spans.map((span) =>
      joinedOf({ tokens: rest.slice(span.start, span.start + span.length) }),
    ),
    links,
  };
};
