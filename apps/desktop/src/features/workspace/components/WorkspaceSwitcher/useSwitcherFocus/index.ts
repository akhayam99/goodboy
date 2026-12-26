import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { switcherStepOf } from '../switcherStepOf';

type Params = {
  readonly ids: ReadonlyArray<string>;
  readonly startId: string | null;
  readonly isFieldShown: boolean;
};

type IdParams = {
  readonly id: string;
};

type KeyParams = {
  readonly event: KeyboardEvent<HTMLElement>;
};

const switcherTargetOf = ({ id }: IdParams): HTMLElement | null =>
  Array.from(document.querySelectorAll<HTMLElement>('[data-switcher-target]')).find(
    (target) => target.dataset.switcherTarget === id,
  ) ?? null;

export const useSwitcherFocus = ({ ids, startId, isFieldShown }: Params) => {
  const fieldRef = useRef<HTMLInputElement | null>(null);
  const [wantedId, setWantedId] = useState<string | null>(startId);
  const activeId = wantedId !== null && ids.includes(wantedId) ? wantedId : startId;
  const isFieldFirstRef = useRef(isFieldShown);
  const hasFieldFirst = useRef(isFieldShown);
  const startIdRef = useRef(startId);

  const focusRow = useCallback(({ id }: IdParams): void => {
    setWantedId(id);
    switcherTargetOf({ id })?.focus();
  }, []);

  const attachField = useCallback((node: HTMLInputElement | null): void => {
    fieldRef.current = node;
    if (node !== null && isFieldFirstRef.current) {
      isFieldFirstRef.current = false;
      node.focus();
    }
  }, []);

  useEffect(() => {
    if (!hasFieldFirst.current && startIdRef.current !== null) {
      switcherTargetOf({ id: startIdRef.current })?.focus();
    }
  }, []);

  const idsKey = ids.join('|');
  useEffect(() => {
    if (
      activeId !== null &&
      fieldRef.current !== null &&
      document.activeElement === document.body
    ) {
      switcherTargetOf({ id: activeId })?.focus();
    }
  }, [idsKey, activeId]);

  const onNavigationKey = ({ event }: KeyParams): boolean => {
    const isInField = event.target === fieldRef.current;
    const isTyping =
      event.key.length === 1 &&
      event.key !== ' ' &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey;
    if (isTyping && !isInField) {
      fieldRef.current?.focus();
      return true;
    }
    if (isInField && (event.key === 'Home' || event.key === 'End')) {
      return false;
    }
    const next = switcherStepOf({ key: event.key, ids, activeId });
    if (next === null) {
      return false;
    }
    event.preventDefault();
    if (next === 'field') {
      if (isFieldShown) {
        fieldRef.current?.focus();
      }
      return true;
    }
    focusRow({ id: next });
    return true;
  };

  return { fieldRef, attachField, activeId, setActiveId: setWantedId, focusRow, onNavigationKey };
};
