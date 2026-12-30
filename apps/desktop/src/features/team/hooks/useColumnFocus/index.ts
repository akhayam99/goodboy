import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { focusedElement } from '../../../../shared/utils/focusedElement';
import { hasFieldFocus } from '../../../../shared/utils/hasFieldFocus';
import type { LastControl } from '../useLastControl';

type Params = {
  readonly columnRef: RefObject<HTMLElement | null>;
  readonly lastControlRef: RefObject<LastControl | null>;
  readonly isShown: boolean;
  readonly sheet: string | null;
  readonly asks: number;
};

type ColumnParams = {
  readonly column: HTMLElement;
};

type LastParams = {
  readonly last: LastControl | null;
};

type Wish = {
  readonly from: Element | null;
};

const FIELD = 'textarea:not(:disabled), input:not(:disabled):not([type="file"])';
const BUTTON = 'button:not(:disabled)';

const placeIn = ({ column }: ColumnParams): HTMLElement | null => {
  const part =
    column.querySelector('[data-aside-form]') ?? column.querySelector('[data-aside-ask]');
  if (part === null) {
    return null;
  }
  return (
    part.querySelector<HTMLElement>(FIELD) ?? part.querySelector<HTMLElement>(BUTTON) ?? column
  );
};

const isGone = ({ last }: LastParams): boolean =>
  last !== null &&
  last.isInColumn &&
  (!last.control.isConnected || last.control.matches(':disabled'));

export const useColumnFocus = ({
  columnRef,
  lastControlRef,
  isShown,
  sheet,
  asks,
}: Params): void => {
  const wish = useRef<Wish | null>(null);
  const lastSheet = useRef(sheet);

  const settle = useCallback((): void => {
    const last = lastControlRef.current;
    if (isGone({ last })) {
      const focused = focusedElement();
      lastControlRef.current = null;
      if (focused === null || focused === last?.control) {
        wish.current ??= { from: null };
      }
    }
    const column = columnRef.current;
    const place = wish.current === null || column === null ? null : placeIn({ column });
    if (wish.current === null || place === null) {
      return;
    }
    const { from } = wish.current;
    wish.current = null;
    if (!hasFieldFocus({ besides: from })) {
      place.focus();
    }
  }, [columnRef, lastControlRef]);

  useEffect(() => {
    const column = columnRef.current;
    if (column === null || !isShown) {
      return;
    }
    const observer = new MutationObserver(settle);
    observer.observe(column, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['disabled'],
    });
    return () => {
      wish.current = null;
      observer.disconnect();
    };
  }, [columnRef, isShown, settle]);

  useEffect(() => {
    if (asks > 0) {
      wish.current = { from: focusedElement() };
      settle();
    }
  }, [asks, settle]);

  useEffect(() => {
    const hasChanged = lastSheet.current !== sheet;
    lastSheet.current = sheet;
    if (hasChanged && isShown && focusedElement() === null) {
      wish.current = { from: null };
      settle();
    }
  }, [sheet, isShown, settle]);
};
