import { useCallback, useEffect, useMemo, useState } from 'react';
import type { DrawnLine } from '../../commandText/commandLine';
import { drawnChangesOf } from '../../commandText/drawnChangesOf';
import { drawnLinesOf } from '../../commandText/drawnLinesOf';
import type { ChangedLine } from '../../commandText/editChangesOf';
import { hasUnseenCharacters } from '../../commandText/hasUnseenCharacters';
import type { RequestToRead } from '../../commandText/requestToReadOf';

const WHOLE_UP_TO = 12;

const CHANGES_UP_TO = 40;

const SCROLLS_FROM = 200;

const FIRST = 5;

const LAST = 4;

const COLUMNS_BEFORE_MEASURE = 80;

const SETTLE_MS = 400;

type ColumnsParams = {
  readonly columns: number;
};

type InViewParams = {
  readonly isInView: boolean;
};

export type CommandReading = Readonly<{
  id: string;
  text: string | null;
  isEdit: boolean;
  path: ReadonlyArray<DrawnLine>;
  place: string | null;
  runNote: string | null;
  isOutsideSandbox: boolean;
  lineCount: number;
  first: ReadonlyArray<DrawnLine>;
  last: ReadonlyArray<DrawnLine>;
  hiddenCount: number;
  isScrolling: boolean;
  isWhole: boolean;
  isAllRead: boolean;
  isSettling: boolean;
  isKeyAllowed: boolean;
  isRevealed: boolean;
  hasUnseen: boolean;
  note: string | null;
  showAllLabel: string | null;
  showAll: () => void;
  reachEnd: () => void;
  measure: (params: ColumnsParams) => void;
  setInView: (params: InViewParams) => void;
}>;

type Params = {
  readonly id: string;
  readonly request: RequestToRead;
  readonly place: string | null;
  readonly folder?: string | null;
  readonly isChangeKept?: boolean;
  readonly isTextSaved?: boolean;
};

type ChangesParams = {
  readonly lines: ReadonlyArray<ChangedLine>;
};

const NO_LINES: ReadonlyArray<DrawnLine> = [];

const READ_ALL = 'You can allow it once all of it is shown.';

const READ_TO_THE_END = 'Scroll to the last line to allow it.';

type RowsParams = {
  readonly lines: ReadonlyArray<DrawnLine>;
};

const shownRowsOf = ({ lines }: RowsParams): number => {
  let changed = 0;
  const end = lines.findIndex((line) => {
    changed += line.change === 'add' || line.change === 'del' ? 1 : 0;
    return changed > CHANGES_UP_TO;
  });
  return end === -1 ? lines.length : end;
};

type PathParams = {
  readonly path: string;
  readonly folder: string | null;
};

const pathInsideOf = ({ path, folder }: PathParams): string =>
  folder !== null && path.startsWith(`${folder}/`) ? path.slice(folder.length + 1) : path;

const hasUnseenLine = ({ lines }: ChangesParams): boolean =>
  lines.some((line) => line.kind !== 'note' && hasUnseenCharacters({ text: line.text }));

export const useCommandReading = ({
  id,
  request,
  place,
  folder = null,
  isChangeKept = false,
  isTextSaved = true,
}: Params): CommandReading => {
  const { text, edit, runNote, isOutsideSandbox } = request;
  const [columns, setColumns] = useState(COLUMNS_BEFORE_MEASURE);
  const [shownKey, setShownKey] = useState<string | null>(null);
  const [endKey, setEndKey] = useState<string | null>(null);
  const [isInView, setIsInView] = useState(false);
  const [settledKey, setSettledKey] = useState<string | null>(null);
  const key = `${id}\n${runNote ?? ''}\n${isOutsideSandbox}\n${text ?? ''}`;
  const lines = useMemo(() => {
    if (edit !== null) {
      return drawnChangesOf({ lines: edit.lines, columns });
    }
    return text === null ? NO_LINES : drawnLinesOf({ text, columns });
  }, [columns, edit, text]);
  const path = useMemo(
    () =>
      edit === null
        ? NO_LINES
        : drawnLinesOf({ text: pathInsideOf({ path: edit.path, folder }), columns }),
    [columns, edit, folder],
  );
  const hasUnseen = useMemo(
    () =>
      edit === null
        ? text !== null && hasUnseenCharacters({ text })
        : hasUnseenCharacters({ text: edit.path }) || hasUnseenLine({ lines: edit.lines }),
    [edit, text],
  );
  const shouldReadAll = edit === null || !isChangeKept;
  const firstCount = shouldReadAll ? FIRST : shownRowsOf({ lines });
  const lastCount = shouldReadAll ? LAST : 0;
  const isLong = shouldReadAll ? lines.length > WHOLE_UP_TO : firstCount < lines.length;
  const isRevealed = isLong && shownKey === key;
  const isHidden = isLong && !isRevealed;
  const isScrolling = isRevealed && lines.length > SCROLLS_FROM;
  const isEndUnread = isScrolling && endKey !== key;
  const canSkipTheRest = !shouldReadAll && isTextSaved;
  const isWhole = canSkipTheRest || (!isHidden && !isEndUnread);
  const drawnKey = isInView && isWhole ? key : null;
  useEffect(() => {
    if (drawnKey === null) {
      setSettledKey(null);
      return;
    }
    const timer = setTimeout(() => setSettledKey(drawnKey), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [drawnKey]);
  const setInView = useCallback(
    ({ isInView: isNowInView }: InViewParams): void => setIsInView(isNowInView),
    [],
  );
  const readNote = isHidden ? READ_ALL : isEndUnread ? READ_TO_THE_END : null;
  return {
    id,
    text,
    isEdit: edit !== null,
    path,
    place,
    runNote,
    isOutsideSandbox,
    lineCount: lines.length,
    first: isHidden ? lines.slice(0, firstCount) : lines,
    last: isHidden && lastCount > 0 ? lines.slice(-lastCount) : NO_LINES,
    hiddenCount: isHidden ? lines.length - firstCount - lastCount : 0,
    isScrolling,
    isWhole,
    isAllRead: !isHidden && !isEndUnread && isInView,
    isSettling: drawnKey === null || settledKey !== drawnKey,
    isKeyAllowed: !isLong && !hasUnseen && !isOutsideSandbox,
    isRevealed,
    hasUnseen,
    note: canSkipTheRest ? null : readNote,
    showAllLabel: isHidden ? `Show all ${lines.length} lines` : null,
    showAll: () => setShownKey(key),
    reachEnd: () => setEndKey(key),
    measure: ({ columns: next }) => setColumns(next),
    setInView,
  };
};
