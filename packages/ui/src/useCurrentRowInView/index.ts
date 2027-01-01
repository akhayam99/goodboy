import { useEffect, useRef, type RefObject } from 'react';
import { appScrollIntoView } from '../appScrollIntoView';

const ROW_ID = 'data-shell-rail-item';
const CURRENT_ROW = `[${ROW_ID}][aria-current="page"]`;

export const useCurrentRowInView = (): RefObject<HTMLDivElement | null> => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const shownRef = useRef<string | null>(null);

  useEffect(() => {
    const row = rootRef.current?.querySelector(CURRENT_ROW) ?? null;
    const id = row?.getAttribute(ROW_ID) ?? null;
    if (id === shownRef.current) {
      return;
    }
    shownRef.current = id;
    appScrollIntoView({ element: row, block: 'nearest' });
  });

  return rootRef;
};
