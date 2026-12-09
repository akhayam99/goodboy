import {
  useContext,
  useId,
  useLayoutEffect,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { cn } from '../../cn';
import { OptionalTooltip } from '../OptionalTooltip';
import { ROW_INTERACTIVE } from '../../rowInteractive';
import { CHECKED_ROW_CLASSES, SELECTED_ROW_CLASSES } from '../../selectedRow';
import { SelectionCheckbox } from '../SelectionCheckbox';
import { TEXT_ROLE } from '../../textRoles';
import { TruncatedText } from '../TruncatedText';
import { ListGridColumnsContext } from './ListGridColumnsContext';
import type { ListGridColumn } from './listGridTemplate';

export type ListGridOverlay = {
  readonly column: string;
  readonly node: ReactNode;
};

export type ListGridKeyedCells = {
  readonly byKey: Readonly<Record<string, ReactNode>>;
};

export type ListGridRowSelection = {
  readonly id: string;
  readonly label: string;
  readonly isChecked: boolean;
  readonly isDisabled?: boolean;
  readonly onToggle: (event: MouseEvent<HTMLButtonElement>) => void;
};

export type ListGridRowProps = {
  readonly cells: ReadonlyArray<ReactNode> | ListGridKeyedCells;
  readonly onSelect?: (event: MouseEvent<HTMLElement>) => void;
  readonly selection?: ListGridRowSelection;
  readonly isSelected?: boolean;
  readonly ariaLabel?: string;
  readonly tooltip?: ReactNode;
  readonly rowHeight?: 28 | 32 | 'stack';
  readonly isOption?: boolean;
  readonly isCursor?: boolean;
  readonly optionId?: string;
  readonly rowKey?: string;
  readonly overlays?: ReadonlyArray<ListGridOverlay>;
  readonly onContextMenu?: (event: MouseEvent<HTMLElement>) => void;
  readonly onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void;
};

type ToneParams = {
  readonly column: ListGridColumn | undefined;
};

type CellParams = ToneParams & {
  readonly cell: ReactNode;
  readonly isFirst: boolean;
};

const toneClass = ({ column }: ToneParams) => {
  if (column?.tone !== undefined) {
    return TEXT_ROLE[column.tone];
  }
  if (column?.isTitle === true) {
    return TEXT_ROLE.label;
  }
  return TEXT_ROLE.secondary;
};

const cellClass = ({ column, cell, isFirst }: CellParams) =>
  cn(
    'min-w-0',
    typeof cell === 'string' || typeof cell === 'number' ? 'truncate' : 'flex items-center gap-2',
    isFirst ? 'col-start-2' : '',
    column?.align === 'end' ? 'justify-self-end justify-end text-right' : '',
    column?.isNumeric === true ? 'tabular-nums' : '',
    column?.isTitle === true ? 'text-ui' : 'text-meta',
    toneClass({ column }),
  );

const HEIGHT_CLASS = { 28: 'h-7', 32: 'h-8', stack: 'min-h-12 py-1' } as const;

const isFilledCell = (cell: ReactNode): boolean =>
  cell !== null && cell !== undefined && cell !== false && cell !== '';

type FilledParams = {
  readonly cells: ReadonlyArray<ReactNode>;
  readonly columns: ReadonlyArray<ListGridColumn>;
};

const filledHideableKeyOf = ({ cells, columns }: FilledParams): string =>
  columns
    .flatMap((column, index) =>
      column.shouldHideWhenEmpty === true && isFilledCell(cells[index]) ? [column.key] : [],
    )
    .join('\n');

type CellListParams = {
  readonly cells: ListGridRowProps['cells'];
  readonly columns: ReadonlyArray<ListGridColumn>;
};

const cellListOf = ({ cells, columns }: CellListParams): ReadonlyArray<ReactNode> => {
  if (!('byKey' in cells)) {
    return cells;
  }
  return columns.map((column) => cells.byKey[column.key] ?? null);
};

type VisibleCell = {
  readonly cell: ReactNode;
  readonly column: ListGridColumn | undefined;
  readonly index: number;
};

type SpannedParams = {
  readonly visible: ReadonlyArray<VisibleCell>;
};

const spannedOf = ({ visible }: SpannedParams): ReadonlyArray<VisibleCell & { span: number }> => {
  const spanned: Array<VisibleCell & { span: number }> = [];
  let position = 0;
  while (position < visible.length) {
    const current = visible[position];
    if (current === undefined) {
      break;
    }
    let span = 1;
    if (current.column?.canSpanEmpty === true) {
      while (
        position + span < visible.length &&
        !isFilledCell(visible[position + span]?.cell) &&
        visible[position + span]?.column?.canSpanEmpty !== true
      ) {
        span += 1;
      }
    }
    spanned.push({ ...current, span });
    position += span;
  }
  return spanned;
};

export const ListGridRow = ({
  cells: given,
  onSelect,
  selection,
  isSelected = false,
  ariaLabel,
  tooltip,
  rowHeight = 32,
  isOption = false,
  isCursor = false,
  optionId,
  rowKey,
  overlays,
  onContextMenu,
  onKeyDown,
}: ListGridRowProps) => {
  const { columns, hiddenKeys, hasHideable, reportFilled } = useContext(ListGridColumnsContext);
  const rowId = useId();
  const cells = cellListOf({ cells: given, columns });
  const filledKey = hasHideable ? filledHideableKeyOf({ cells, columns }) : '';
  useLayoutEffect(() => {
    if (!hasHideable) {
      return;
    }
    reportFilled({ rowId, keys: filledKey === '' ? [] : filledKey.split('\n') });
    return () => reportFilled({ rowId, keys: null });
  }, [hasHideable, filledKey, reportFilled, rowId]);
  const visible = cells.flatMap((cell, index) => {
    const column = columns[index];
    return column !== undefined && hiddenKeys.has(column.key) ? [] : [{ cell, column, index }];
  });
  const shown = spannedOf({ visible });
  const body = shown.map(({ cell, column, index, span }, position) => {
    const props = {
      'data-list-grid-cell': column?.key,
      style: span > 1 ? { gridColumnEnd: `span ${span}` } : undefined,
      className: cellClass({ column, cell, isFirst: position === 0 }),
    };
    if ((typeof cell === 'string' || typeof cell === 'number') && tooltip === undefined) {
      return (
        <TruncatedText key={column?.key ?? index} {...props}>
          {cell}
        </TruncatedText>
      );
    }
    return (
      <span key={column?.key ?? index} {...props}>
        {cell}
      </span>
    );
  });
  const rowClass = cn(
    'col-span-full grid grid-cols-subgrid items-center rounded-md text-left',
    HEIGHT_CLASS[rowHeight],
  );
  const itemRole = isOption ? 'presentation' : undefined;
  if (onSelect === undefined) {
    return (
      <li role={itemRole} className="col-span-full grid grid-cols-subgrid">
        <div className={rowClass}>{body}</div>
      </li>
    );
  }
  const overlayNodes = (overlays ?? []).flatMap(({ column, node }) => {
    const index = visible.findIndex((shownCell) => shownCell.column?.key === column);
    const shownColumn = visible[index]?.column;
    return node === undefined || node === null || index === -1
      ? []
      : [
          <span
            key={column}
            data-list-grid-aside=""
            style={{ gridColumn: index + 2, gridRow: 1 }}
            onContextMenu={onContextMenu}
            className={cn(
              cellClass({ column: shownColumn, cell: node, isFirst: false }),
              'pointer-events-none z-10 [&>*]:pointer-events-auto',
            )}
          >
            {node}
          </span>,
        ];
  });
  const hasOverlay = overlayNodes.length > 0;
  const isChecked = selection?.isChecked === true;
  return (
    <li
      role={itemRole}
      data-row=""
      data-select-id={selection?.id}
      className={cn(
        'group/grid-row col-span-full grid grid-cols-subgrid',
        selection !== undefined && 'group/select-row',
      )}
    >
      <OptionalTooltip content={tooltip}>
        <button
          type="button"
          id={optionId}
          role={isOption ? 'option' : undefined}
          tabIndex={isOption ? -1 : undefined}
          data-list-grid-row=""
          data-row-key={rowKey}
          data-selected={isSelected}
          data-checked={selection === undefined ? undefined : isChecked}
          data-cursor={isCursor ? true : undefined}
          aria-selected={isOption ? isSelected : undefined}
          aria-current={!isOption && isSelected ? 'true' : undefined}
          aria-label={ariaLabel}
          onClick={onSelect}
          style={
            hasOverlay || selection !== undefined ? { gridRow: 1, gridColumn: '1 / -1' } : undefined
          }
          onContextMenu={onContextMenu}
          onKeyDown={onKeyDown}
          className={cn(
            rowClass,
            'select-none',
            ROW_INTERACTIVE,
            SELECTED_ROW_CLASSES,
            CHECKED_ROW_CLASSES,
            isCursor && !isSelected && 'bg-hover',
            hasOverlay && 'group-has-[[data-list-grid-aside]:hover]/grid-row:bg-hover',
          )}
        >
          {body}
        </button>
      </OptionalTooltip>
      {selection === undefined ? null : (
        <span style={{ gridColumn: 1, gridRow: 1 }} className="z-10 flex items-center">
          <SelectionCheckbox
            checked={isChecked}
            label={selection.label}
            disabled={selection.isDisabled}
            onToggle={selection.onToggle}
          />
        </span>
      )}
      {overlayNodes}
    </li>
  );
};
