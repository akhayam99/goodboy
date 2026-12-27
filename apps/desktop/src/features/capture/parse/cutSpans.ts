import type { TextSpan } from './captureParseTypes';

type Params = {
  readonly text: string;
  readonly spans: ReadonlyArray<TextSpan>;
};

const MARKS_AFTER = /^[,;:.!?)]+/;
const MARKS_AT_START = /^[\s,;:.-]+/;
const MARKS_AT_END = /[\s,;:-]+$/;

export const cutSpans = ({ text, spans }: Params): string => {
  if (spans.length === 0) {
    return text.trim();
  }
  let kept = '';
  let from = 0;
  for (const span of [...spans].sort((one, two) => one.start - two.start)) {
    const before = text.slice(from, span.start);
    kept = kept === '' ? before : `${kept.trimEnd()} ${before.trimStart()}`;
    const marks = MARKS_AFTER.exec(text.slice(span.end))?.[0] ?? '';
    from = span.end + marks.length;
  }
  const rest = text.slice(from);
  return `${kept.trimEnd()} ${rest.trimStart()}`
    .replace(MARKS_AT_START, '')
    .replace(MARKS_AT_END, '');
};
