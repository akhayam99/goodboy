import { canonicalizeMarkerEdits } from '../context/canonicalizeMarkerEdits';

const ENVELOPE_NAMES: ReadonlySet<string> = new Set(['artifact']);

type TextParams = {
  readonly text: string;
};

type OffsetParams = {
  readonly offset: number;
};

export type RepairedEnvelope = {
  readonly text: string;
  readonly toOriginal: (params: OffsetParams) => number;
};

type Shift = {
  readonly repairedStart: number;
  readonly repairedEnd: number;
  readonly originalStart: number;
  readonly originalEnd: number;
};

export const repairArtifactEnvelope = ({ text }: TextParams): RepairedEnvelope => {
  const shifts: Shift[] = [];
  let out = '';
  let cursor = 0;
  for (const edit of canonicalizeMarkerEdits({ text, only: ENVELOPE_NAMES })) {
    if (edit.text === text.slice(edit.start, edit.end)) {
      continue;
    }
    out += text.slice(cursor, edit.start);
    shifts.push({
      repairedStart: out.length,
      repairedEnd: out.length + edit.text.length,
      originalStart: edit.start,
      originalEnd: edit.end,
    });
    out += edit.text;
    cursor = edit.end;
  }
  if (shifts.length === 0) {
    return { text, toOriginal: ({ offset }) => offset };
  }
  out += text.slice(cursor);
  const toOriginal = ({ offset }: OffsetParams): number => {
    let delta = 0;
    for (const shift of shifts) {
      if (offset <= shift.repairedStart) {
        break;
      }
      if (offset < shift.repairedEnd) {
        return shift.originalEnd;
      }
      delta = shift.repairedEnd - shift.originalEnd;
    }
    return offset - delta;
  };
  return { text: out, toOriginal };
};
