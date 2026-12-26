import { useMemo, useState } from 'react';
import type { DrawnLine } from '../../commandText/commandLine';
import { drawnLinesOf } from '../../commandText/drawnLinesOf';
import { hasUnseenCharacters } from '../../commandText/hasUnseenCharacters';

const WHOLE_UP_TO = 12;

const SCROLLS_FROM = 200;

const FIRST = 5;

const LAST = 4;

const COLUMNS_BEFORE_MEASURE = 80;

type ColumnsParams = {
  readonly columns: number;
};

export type CommandReading = Readonly<{
  id: string;
  text: string | null;
  place: string | null;
  runNote: string | null;
  lineCount: number;
  first: ReadonlyArray<DrawnLine>;
  last: ReadonlyArray<DrawnLine>;
  hiddenCount: number;
  isScrolling: boolean;
  isWhole: boolean;
  isKeyAllowed: boolean;
  isRevealed: boolean;
  hasUnseen: boolean;
  note: string | null;
  showAllLabel: string | null;
  showAll: () => void;
  reachEnd: () => void;
  measure: (params: ColumnsParams) => void;
}>;

type Params = {
  readonly id: string;
  readonly text: string | null;
  readonly place: string | null;
  readonly runNote?: string | null;
};

const NO_LINES: ReadonlyArray<DrawnLine> = [];

const READ_ALL = 'You can allow it once all of it is shown.';

const READ_TO_THE_END = 'Scroll to the last line to allow it.';

export const useCommandReading = ({ id, text, place, runNote = null }: Params): CommandReading => {
  const [columns, setColumns] = useState(COLUMNS_BEFORE_MEASURE);
  const [shownKey, setShownKey] = useState<string | null>(null);
  const [endKey, setEndKey] = useState<string | null>(null);
  const key = `${id}\n${runNote ?? ''}\n${text ?? ''}`;
  const lines = useMemo(
    () => (text === null ? NO_LINES : drawnLinesOf({ text, columns })),
    [columns, text],
  );
  const hasUnseen = useMemo(() => text !== null && hasUnseenCharacters({ text }), [text]);
  const isLong = lines.length > WHOLE_UP_TO;
  const isRevealed = isLong && shownKey === key;
  const isHidden = isLong && !isRevealed;
  const isScrolling = isRevealed && lines.length > SCROLLS_FROM;
  const isEndUnread = isScrolling && endKey !== key;
  return {
    id,
    text,
    place,
    runNote,
    lineCount: lines.length,
    first: isHidden ? lines.slice(0, FIRST) : lines,
    last: isHidden ? lines.slice(-LAST) : NO_LINES,
    hiddenCount: isHidden ? lines.length - FIRST - LAST : 0,
    isScrolling,
    isWhole: !isHidden && !isEndUnread,
    isKeyAllowed: !isLong && !hasUnseen,
    isRevealed,
    hasUnseen,
    note: isHidden ? READ_ALL : isEndUnread ? READ_TO_THE_END : null,
    showAllLabel: isHidden ? `Show all ${lines.length} lines` : null,
    showAll: () => setShownKey(key),
    reachEnd: () => setEndKey(key),
    measure: ({ columns: next }) => setColumns(next),
  };
};
