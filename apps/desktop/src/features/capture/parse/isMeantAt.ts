import type { CaptureToken, Span } from './captureParseTypes';
import { CONNECTING_WORDS } from './captureVocabulary';

type Params = {
  readonly tokens: ReadonlyArray<CaptureToken>;
  readonly span: Span;
  readonly beside: ReadonlyArray<Span>;
};

export const isMeantAt = ({ tokens, span, beside }: Params): boolean => {
  const end = span.start + span.length;
  const next = tokens[end];
  return (
    span.start === 0 ||
    next === undefined ||
    tokens[end - 1]?.hasStop === true ||
    tokens[span.start - 1]?.hasStop === true ||
    CONNECTING_WORDS.has(next.key) ||
    beside.some((other) => other.start === end || other.start + other.length === span.start)
  );
};
