import {
  useCallback,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';
import { useDragLasso } from '../useDragLasso';
import { useMultiSelect } from '../useMultiSelect';
import { useSelectionKeys } from '../useSelectionKeys';

type ClickEvent = Pick<ReactMouseEvent, 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'>;

type Params<T extends string> = {
  readonly orderedIds: ReadonlyArray<T>;
  readonly containerRef: RefObject<HTMLElement | null>;
  readonly isEnabled?: boolean;
  readonly onDelete?: () => void;
  readonly ignoreSelector?: string;
  readonly rowSelector?: string;
};

type RowClickParams<T extends string> = {
  readonly id: T;
  readonly event: ClickEvent;
};

type SelectionKeyEvent = Pick<
  ReactKeyboardEvent,
  'key' | 'shiftKey' | 'target' | 'stopPropagation' | 'preventDefault'
>;

type ContainerProps = Readonly<Record<'data-selecting', boolean>> & {
  readonly onPointerDown: (event: ReactPointerEvent) => void;
  readonly onKeyDown: (event: SelectionKeyEvent) => void;
};

type LassoRect = {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
};

export type ListSelection<T extends string> = {
  readonly selectedIds: ReadonlyArray<T>;
  readonly hasSelection: boolean;
  readonly isSelected: (id: T) => boolean;
  readonly toggle: (id: T) => void;
  readonly selectRange: (id: T) => void;
  readonly selectIds: (ids: ReadonlyArray<T>, mode: 'replace' | 'add') => void;
  readonly selectAll: () => void;
  readonly clear: () => void;
  readonly onRowClick: (params: RowClickParams<T>) => boolean;
  readonly containerProps: ContainerProps;
  readonly lassoRect: LassoRect | null;
};

const ROW_SELECTOR = '[data-select-id]';

export const useListSelection = <T extends string>({
  orderedIds,
  containerRef,
  isEnabled = true,
  onDelete,
  ignoreSelector,
  rowSelector,
}: Params<T>): ListSelection<T> => {
  const multi = useMultiSelect<T>(orderedIds);
  const { selected, isSelected, toggle, selectAll, clear, selectIds, selectRange } = multi;
  const hasSelection = selected.length > 0;
  const cursorRef = useRef<T | null>(null);

  const onSelectIds = useCallback(
    (ids: ReadonlyArray<string>, mode: 'replace' | 'add') => {
      selectIds(
        orderedIds.filter((id) => ids.includes(id)),
        mode,
      );
    },
    [orderedIds, selectIds],
  );

  const lasso = useDragLasso<string>({
    containerRef,
    onSelect: onSelectIds,
    ignoreSelector,
    rowSelector,
  });

  const toggleById = useCallback(
    (id: string) => {
      const known = orderedIds.find((entry) => entry === id);
      if (known !== undefined) {
        toggle(known);
      }
    },
    [orderedIds, toggle],
  );

  useSelectionKeys({
    containerRef,
    hasSelection,
    onToggle: toggleById,
    onSelectAll: selectAll,
    onDelete,
    isEnabled,
  });

  const onRowClick = useCallback(
    ({ id, event }: RowClickParams<T>): boolean => {
      cursorRef.current = id;
      if (event.shiftKey) {
        selectRange(id);
        return true;
      }
      if (event.metaKey || event.ctrlKey || event.altKey || hasSelection) {
        toggle(id);
        return true;
      }
      return false;
    },
    [hasSelection, selectRange, toggle],
  );

  const onKeyDown = useCallback(
    (event: SelectionKeyEvent) => {
      if (event.key === 'Escape' && hasSelection) {
        event.stopPropagation();
        cursorRef.current = null;
        clear();
        return;
      }
      const isArrow = event.key === 'ArrowDown' || event.key === 'ArrowUp';
      if (!isArrow || !event.shiftKey || !isEnabled) {
        return;
      }
      const target = event.target instanceof Element ? event.target.closest(ROW_SELECTOR) : null;
      const focusedId = target?.getAttribute('data-select-id') ?? null;
      const from =
        cursorRef.current ?? orderedIds.find((id) => id === focusedId) ?? selected.at(-1) ?? null;
      if (from === null) {
        return;
      }
      const step = event.key === 'ArrowDown' ? 1 : -1;
      const next = orderedIds[orderedIds.indexOf(from) + step];
      if (next === undefined) {
        return;
      }
      event.preventDefault();
      if (!hasSelection) {
        toggle(from);
      }
      cursorRef.current = next;
      selectRange(next);
    },
    [clear, hasSelection, isEnabled, orderedIds, selectRange, selected, toggle],
  );

  return {
    selectedIds: selected,
    hasSelection,
    isSelected,
    toggle,
    selectRange,
    selectIds,
    selectAll,
    clear,
    onRowClick,
    containerProps: {
      onPointerDown: lasso.onPointerDown,
      onKeyDown,
      'data-selecting': hasSelection,
    },
    lassoRect: lasso.rect,
  };
};
