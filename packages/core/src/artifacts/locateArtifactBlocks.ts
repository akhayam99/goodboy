import { repairArtifactEnvelope, type RepairedEnvelope } from './repairArtifactEnvelope';
import { scanArtifactBlocks, type ArtifactBlock, type ArtifactBlockSpan } from './grammar';

const FENCE_LINE_RE = /^(?:`{3,}|~{3,})[ \t]*([A-Za-z0-9_-]*)[ \t]*$/;
const WRAPPER_FENCE_INFOS: ReadonlySet<string> = new Set([
  '',
  'json',
  'jsonc',
  'artifact',
  'markdown',
  'md',
]);
const OPEN_PREFIX = '<<artifact';
const CLOSE_LINE = '<</artifact>>';

type Line = {
  readonly start: number;
  readonly text: string;
};

const linesFrom = (text: string, from: number): ReadonlyArray<Line> => {
  const lines: Line[] = [];
  let start = from;
  while (start <= text.length) {
    const end = text.indexOf('\n', start);
    const stop = end === -1 ? text.length : end;
    lines.push({ start, text: text.slice(start, stop) });
    if (end === -1) {
      break;
    }
    start = end + 1;
  }
  return lines;
};

const lastCloseLineStart = (text: string, from: number): number | null => {
  const closes = linesFrom(text, from).filter((line) => line.text.trim() === CLOSE_LINE);
  return closes.at(-1)?.start ?? null;
};

const isWrapperFence = (line: string): boolean => {
  const match = FENCE_LINE_RE.exec(line.trim());
  return match !== null && WRAPPER_FENCE_INFOS.has((match[1] ?? '').toLowerCase());
};

type FencedEnvelope = {
  readonly fenceStart: number;
  readonly start: number;
};

const fencedEnvelope = (text: string): FencedEnvelope | null => {
  const lines = linesFrom(text, 0);
  for (let index = 0; index < lines.length; index += 1) {
    if (!isWrapperFence(lines[index]!.text)) {
      continue;
    }
    const next = lines.slice(index + 1).find((line) => line.text.trim().length > 0);
    if (next !== undefined && next.text.trimStart().startsWith(OPEN_PREFIX)) {
      return { fenceStart: lines[index]!.start, start: next.start };
    }
  }
  return null;
};

const closingFenceEnd = (text: string, from: number): number => {
  const next = linesFrom(text, from).find((line) => line.text.trim().length > 0);
  if (next === undefined || !isWrapperFence(next.text)) {
    return from;
  }
  const end = text.indexOf('\n', next.start);
  return end === -1 ? text.length : end + 1;
};

type TextParams = {
  readonly text: string;
};

const repairedSpansOf = ({ text }: TextParams): ReadonlyArray<ArtifactBlockSpan> => {
  const spans = scanArtifactBlocks({ text }).spans;
  if (spans.length > 0) {
    return spans;
  }
  const envelope = fencedEnvelope(text);
  if (envelope === null) {
    return [];
  }
  return scanArtifactBlocks({ text: text.slice(envelope.start) }).spans.map((span) => ({
    attrs: span.attrs,
    start: envelope.fenceStart,
    bodyStart: span.bodyStart + envelope.start,
    bodyEnd: span.bodyEnd + envelope.start,
    end: span.complete
      ? closingFenceEnd(text, span.end + envelope.start)
      : span.end + envelope.start,
    complete: span.complete,
  }));
};

type SpanParams = TextParams & {
  readonly span: ArtifactBlockSpan;
};

const promoted = ({ text, span }: SpanParams): ArtifactBlockSpan => {
  if (span.complete) {
    return span;
  }
  const close = lastCloseLineStart(text, span.bodyStart);
  if (close === null) {
    return { ...span, bodyEnd: text.length };
  }
  return { ...span, bodyEnd: Math.max(span.bodyStart, close - 1), complete: true };
};

type MapParams = {
  readonly span: ArtifactBlockSpan;
  readonly repaired: RepairedEnvelope;
};

const mapped = ({ span, repaired }: MapParams): ArtifactBlockSpan => ({
  attrs: span.attrs,
  start: repaired.toOriginal({ offset: span.start }),
  bodyStart: repaired.toOriginal({ offset: span.bodyStart }),
  bodyEnd: repaired.toOriginal({ offset: span.bodyEnd }),
  end: repaired.toOriginal({ offset: span.end }),
  complete: span.complete,
});

export const locateArtifactBlocks = (text: string): ReadonlyArray<ArtifactBlock> => {
  const repaired = repairArtifactEnvelope({ text });
  return repairedSpansOf({ text: repaired.text }).map((span) => {
    const located = mapped({ span: promoted({ text: repaired.text, span }), repaired });
    return {
      attrs: located.attrs,
      body: text.slice(located.bodyStart, located.bodyEnd),
      complete: located.complete,
    };
  });
};

export const locateArtifactSpans = (text: string): ReadonlyArray<ArtifactBlockSpan> => {
  const repaired = repairArtifactEnvelope({ text });
  return repairedSpansOf({ text: repaired.text }).map((span) => mapped({ span, repaired }));
};
