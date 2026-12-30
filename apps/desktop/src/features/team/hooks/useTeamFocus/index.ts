import { appScrollIntoView } from '@goodboy/ui';
import { useCallback, useEffect, useRef, type FocusEvent, type RefObject } from 'react';
import { focusedElement } from '../../../../shared/utils/focusedElement';

type Params = {
  readonly contentRef: RefObject<HTMLElement | null>;
  readonly rowKeys: ReadonlyArray<string>;
  readonly leftKey: string | null;
  readonly cursor: string | null;
};

type RowParams = Pick<Params, 'contentRef'> & {
  readonly key: string | undefined;
};

type TeamFocus = {
  readonly noteFocus: (event: FocusEvent<HTMLElement>) => void;
};

const ROW = '[data-team-row]';

const drawnRowOf = ({ contentRef, key }: RowParams): HTMLElement | undefined =>
  [...(contentRef.current?.querySelectorAll<HTMLElement>(ROW) ?? [])].find(
    (row) => row.dataset.teamRow === key,
  );

const focusTeamRow = ({ contentRef, key }: RowParams): void =>
  drawnRowOf({ contentRef, key })?.querySelector<HTMLElement>('button')?.focus();

export const useTeamFocus = ({ contentRef, rowKeys, leftKey, cursor }: Params): TeamFocus => {
  const focused = useRef<{ readonly key: string; readonly index: number } | null>(null);
  const keysRef = useRef(rowKeys);
  keysRef.current = rowKeys;

  const noteFocus = useCallback(({ target }: FocusEvent<HTMLElement>) => {
    const key = target.closest<HTMLElement>(ROW)?.dataset.teamRow;
    focused.current = key === undefined ? null : { key, index: keysRef.current.indexOf(key) };
  }, []);

  useEffect(() => {
    if (leftKey !== null && focusedElement() === null) {
      focusTeamRow({ contentRef, key: leftKey });
    }
  }, [leftKey, contentRef]);

  useEffect(() => {
    if (cursor !== null) {
      appScrollIntoView({ element: drawnRowOf({ contentRef, key: cursor }), block: 'nearest' });
    }
  }, [cursor, contentRef]);

  useEffect(() => {
    const last = focused.current;
    if (last === null || focusedElement() !== null || rowKeys.includes(last.key)) {
      return;
    }
    focused.current = null;
    focusTeamRow({ contentRef, key: rowKeys[Math.min(last.index, rowKeys.length - 1)] });
  }, [rowKeys, contentRef]);

  return { noteFocus };
};
