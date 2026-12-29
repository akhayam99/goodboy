import { useCallback, useEffect, useRef, type FocusEvent, type RefObject } from 'react';

type Params = {
  readonly contentRef: RefObject<HTMLElement | null>;
  readonly rowKeys: ReadonlyArray<string>;
};

type TeamFocus = {
  readonly noteFocus: (event: FocusEvent<HTMLElement>) => void;
};

const ROW = '[data-team-row]';

export const useTeamFocus = ({ contentRef, rowKeys }: Params): TeamFocus => {
  const focused = useRef<{ readonly key: string; readonly index: number } | null>(null);
  const keysRef = useRef(rowKeys);
  keysRef.current = rowKeys;

  const noteFocus = useCallback(({ target }: FocusEvent<HTMLElement>) => {
    const key = target.closest<HTMLElement>(ROW)?.dataset.teamRow;
    focused.current = key === undefined ? null : { key, index: keysRef.current.indexOf(key) };
  }, []);

  useEffect(() => {
    const last = focused.current;
    const isFocusLost = document.activeElement === null || document.activeElement === document.body;
    if (last === null || !isFocusLost || rowKeys.includes(last.key)) {
      return;
    }
    focused.current = null;
    const nextKey = rowKeys[Math.min(last.index, rowKeys.length - 1)];
    const rows = [...(contentRef.current?.querySelectorAll<HTMLElement>(ROW) ?? [])];
    rows
      .find((row) => row.dataset.teamRow === nextKey)
      ?.querySelector<HTMLElement>('button')
      ?.focus();
  }, [rowKeys, contentRef]);

  return { noteFocus };
};
