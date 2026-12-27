import type { CommandMark, CommandPart, DrawnLine } from './commandLine';
import { commandPartsOf } from './commandPartsOf';

const WIDE =
  /[\p{Extended_Pictographic}\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]/u;

const COMBINING = /\p{M}/u;

const MARK_PADDING = 2;

type Unit = Readonly<{ text: string; width: number; mark: CommandMark | null }>;

type CharParams = {
  readonly char: string;
};

const widthOf = ({ char }: CharParams): number => {
  if (char <= '~') {
    return 1;
  }
  if (COMBINING.test(char)) {
    return 0;
  }
  return WIDE.test(char) ? 2 : 1;
};

type LineParams = {
  readonly line: string;
};

const unitsOf = ({ line }: LineParams): ReadonlyArray<Unit> =>
  commandPartsOf({ line }).flatMap((part): ReadonlyArray<Unit> =>
    part.kind === 'mark'
      ? [{ text: part.text, width: part.label.length + MARK_PADDING, mark: part }]
      : Array.from(part.text, (char) => ({ text: char, width: widthOf({ char }), mark: null })),
  );

type EndParams = {
  readonly units: ReadonlyArray<Unit>;
  readonly from: number;
  readonly columns: number;
};

type UnitParams = {
  readonly unit: Unit | undefined;
};

const isSpace = ({ unit }: UnitParams): boolean => unit?.mark === null && unit.text === ' ';

const endOfRow = ({ units, from, columns }: EndParams): number => {
  let end = from;
  let width = 0;
  for (; end < units.length; end += 1) {
    width += units[end]?.width ?? 0;
    if (width > columns) {
      break;
    }
  }
  if (end >= units.length) {
    return units.length;
  }
  if (isSpace({ unit: units[end] })) {
    return end + 1;
  }
  for (let at = end - 1; at > from; at -= 1) {
    if (isSpace({ unit: units[at] }) && !isSpace({ unit: units[at - 1] })) {
      return at + 1;
    }
  }
  return Math.max(end, from + 1);
};

type PartsParams = {
  readonly units: ReadonlyArray<Unit>;
};

const joinedPartsOf = ({ units }: PartsParams): ReadonlyArray<CommandPart> => {
  const parts: CommandPart[] = [];
  let text = '';
  for (const unit of units) {
    if (unit.mark === null) {
      text += unit.text;
      continue;
    }
    if (text !== '') {
      parts.push({ kind: 'text', text });
      text = '';
    }
    parts.push(unit.mark);
  }
  if (text !== '') {
    parts.push({ kind: 'text', text });
  }
  return parts;
};

type Params = {
  readonly text: string;
  readonly columns: number;
};

export const drawnLinesOf = ({ text, columns }: Params): ReadonlyArray<DrawnLine> =>
  text.split('\n').flatMap((line): ReadonlyArray<DrawnLine> => {
    const units = unitsOf({ line });
    const rows: DrawnLine[] = [];
    let from = 0;
    do {
      const end = endOfRow({ units, from, columns });
      rows.push({
        parts: joinedPartsOf({ units: units.slice(from, end) }),
        isWrapped: from > 0,
      });
      from = end;
    } while (from < units.length);
    return rows;
  });
