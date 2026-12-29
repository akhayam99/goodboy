import { useCallback, useEffect, useRef, type FocusEvent, type RefObject } from 'react';

type Params = {
  readonly contentRef: RefObject<HTMLElement | null>;
  readonly rowKeys: ReadonlyArray<string>;
  readonly leftKey: string | null;
};

type RowParams = Pick<Params, 'contentRef'> & {
  readonly key: string | undefined;
};

type TeamFocus = {
  readonly noteFocus: (event: FocusEvent<HTMLElement>) => void;
};

const ROW = '[data-team-row]';

const isFocusLost = (): boolean =>
  document.activeElement === null || document.activeElement === document.body;

const focusRow = ({ contentRef, key }: RowParams): void => {
  const rows = [...(contentRef.current?.querySelectorAll<HTMLElement>(ROW) ?? [])];
  rows
    .find((row) => row.dataset.teamRow === key)
    ?.querySelector<HTMLElement>('button')
    ?.focus();
};

export const useTeamFocus = ({ contentRef, rowKeys, leftKey }: Params): TeamFocus => {
  const focused = useRef<{ readonly key: string; readonly index: number } | null>(null);
  const keysRef = useRef(rowKeys);
  keysRef.current = rowKeys;

  const noteFocus = useCallback(({ target }: FocusEvent<HTMLElement>) => {
    const key = target.closest<HTMLElement>(ROW)?.dataset.teamRow;
    focused.current = key === undefined ? null : { key, index: keysRef.current.indexOf(key) };
  }, []);

  useEffect(() => {
    if (leftKey !== null && isFocusLost()) {
      focusRow({ contentRef, key: leftKey });
    }
  }, [leftKey, contentRef]);

  useEffect(() => {
    const last = focused.current;
    if (last === null || !isFocusLost() || rowKeys.includes(last.key)) {
      return;
    }
    focused.current = null;
    focusRow({ contentRef, key: rowKeys[Math.min(last.index, rowKeys.length - 1)] });
  }, [rowKeys, contentRef]);

  return { noteFocus };
};
