import { outcomeTagEndOf } from './outcomeTagEndOf';

export type OutcomeMarker = Readonly<{
  start: number;
  end: number;
  isClose: boolean;
}>;

type OutcomeBlock = Readonly<{
  start: number;
  end: number;
  body: string;
}>;

export type OutcomeScan = Readonly<{
  blocks: ReadonlyArray<OutcomeBlock>;
  strays: ReadonlyArray<OutcomeMarker>;
  openTailAt: number | null;
}>;

const MARKER_NAME = 'outcome';
const MARKER_LEAD_MAX = 6;
const ASCII_UPPER_RE = /[A-Z]/g;

type TextParams = {
  readonly text: string;
};

type CharParams = TextParams & {
  readonly at: number;
};

const isMarkerWordAt = ({ text, at }: CharParams): boolean => {
  const char = text.charAt(at);
  return (
    (char >= 'a' && char <= 'z') || (char >= 'A' && char <= 'Z') || char === '-' || char === '_'
  );
};

const asciiLowerOf = ({ text }: TextParams): string =>
  text.replace(ASCII_UPPER_RE, (char) => char.toLowerCase());

const leadStartOf = ({ text, at }: CharParams): number => {
  let start = at;
  while (
    start > 0 &&
    at - start < MARKER_LEAD_MAX &&
    (text.charAt(start - 1) === '<' || text.charAt(start - 1) === '/')
  ) {
    start -= 1;
  }
  return start;
};

const markersOf = ({ text }: TextParams): ReadonlyArray<OutcomeMarker> => {
  const lower = asciiLowerOf({ text });
  const markers: OutcomeMarker[] = [];
  let at = lower.indexOf(MARKER_NAME);
  while (at !== -1) {
    const nameEnd = at + MARKER_NAME.length;
    const start = leadStartOf({ text, at });
    const lead = text.slice(start, at);
    const isNamed =
      lead.includes('<') &&
      !isMarkerWordAt({ text, at: nameEnd }) &&
      start >= (markers.at(-1)?.end ?? 0);
    if (isNamed) {
      const isDouble = lead.includes('<<');
      const end = outcomeTagEndOf({ text, from: nameEnd, isDouble });
      if (end > nameEnd || isDouble) {
        markers.push({ start, end, isClose: lead.includes('/') });
      }
    }
    at = lower.indexOf(MARKER_NAME, nameEnd);
  }
  return markers;
};

export const scanOutcome = ({ text }: TextParams): OutcomeScan => {
  const blocks: OutcomeBlock[] = [];
  const strays: OutcomeMarker[] = [];
  let open: OutcomeMarker | null = null;
  for (const marker of markersOf({ text })) {
    if (open === null) {
      if (marker.isClose) {
        strays.push(marker);
        continue;
      }
      open = marker;
      continue;
    }
    blocks.push({ start: open.start, end: marker.end, body: text.slice(open.end, marker.start) });
    open = null;
  }
  return { blocks, strays, openTailAt: open === null ? null : open.start };
};
