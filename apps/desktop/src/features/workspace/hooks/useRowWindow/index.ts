import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type RefObject,
} from 'react';
import { appScrollTo } from '@goodboy/ui';

type Params = {
  readonly count: number;
  readonly pitchPx: number;
  readonly overscan: number;
  readonly currentRowId: string | null;
  readonly indexOfRow: (rowId: string) => number | null;
};

type View = {
  readonly firstRow: number;
  readonly rowsInView: number;
};

export type RowWindow = {
  readonly viewportRef: RefObject<HTMLDivElement | null>;
  readonly onViewportScroll: () => void;
  readonly onFocusCapture: (event: FocusEvent<HTMLElement>) => void;
  readonly onBlurCapture: (event: FocusEvent<HTMLElement>) => void;
  readonly start: number;
  readonly end: number;
  readonly beforePx: number;
  readonly afterPx: number;
};

const ROW_ID_ATTRIBUTE = 'data-shell-rail-item';

const FADE_PX = 8;

export const useRowWindow = ({
  count,
  pitchPx,
  overscan,
  currentRowId,
  indexOfRow,
}: Params): RowWindow => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ firstRow: 0, rowsInView: 0 });
  const [focusedRow, setFocusedRow] = useState<number | null>(null);

  const measure = useCallback(() => {
    const element = viewportRef.current;
    if (element === null) {
      return;
    }
    const firstRow = Math.floor(element.scrollTop / pitchPx);
    const rowsInView = element.clientHeight > 0 ? Math.ceil(element.clientHeight / pitchPx) + 1 : 0;
    setView((known) =>
      known.firstRow === firstRow && known.rowsInView === rowsInView
        ? known
        : { firstRow, rowsInView },
    );
  }, [pitchPx]);

  useLayoutEffect(() => {
    measure();
    const element = viewportRef.current;
    if (element === null) {
      return;
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [measure]);

  const onFocusCapture = useCallback(
    (event: FocusEvent<HTMLElement>) => {
      const rowId = event.target.closest(`[${ROW_ID_ATTRIBUTE}]`)?.getAttribute(ROW_ID_ATTRIBUTE);
      setFocusedRow(rowId === null || rowId === undefined ? null : indexOfRow(rowId));
    },
    [indexOfRow],
  );

  const onBlurCapture = useCallback((event: FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setFocusedRow(null);
    }
  }, []);

  const isMeasured = view.rowsInView > 0;
  const currentRow = currentRowId === null ? null : indexOfRow(currentRowId);
  const placedRowIdRef = useRef<string | null>(null);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (currentRow === null) {
      placedRowIdRef.current = null;
      return;
    }
    if (viewport === null || !isMeasured || placedRowIdRef.current === currentRowId) {
      return;
    }
    placedRowIdRef.current = currentRowId;
    const rowTop = currentRow * pitchPx;
    const viewTop = viewport.scrollTop + (viewport.scrollTop > 0 ? FADE_PX : 0);
    const viewBottom = viewport.scrollTop + viewport.clientHeight - FADE_PX;
    if (rowTop >= viewTop && rowTop + pitchPx <= viewBottom) {
      return;
    }
    appScrollTo({
      viewport,
      top: Math.max(0, rowTop - Math.max(FADE_PX, (viewport.clientHeight - pitchPx) / 2)),
    });
    measure();
  }, [currentRowId, currentRow, isMeasured, pitchPx, measure]);

  const visibleStart = Math.max(0, view.firstRow - overscan);
  const visibleEnd = Math.min(count, view.firstRow + view.rowsInView + overscan);
  const focusStart = focusedRow === null ? visibleStart : Math.max(0, focusedRow - overscan);
  const focusEnd = focusedRow === null ? visibleEnd : Math.min(count, focusedRow + overscan + 1);
  const start = isMeasured ? Math.min(visibleStart, focusStart) : 0;
  const end = isMeasured ? Math.max(visibleEnd, focusEnd) : 0;
  return {
    viewportRef,
    onViewportScroll: measure,
    onFocusCapture,
    onBlurCapture,
    start,
    end,
    beforePx: start * pitchPx,
    afterPx: Math.max(0, count - end) * pitchPx,
  };
};
