import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { cn } from '../../cn';
import { useEscapeLayer } from '../../useEscapeLayer';
import { SpineRow } from './SpineRow';
import { SpineLanes } from './SpineLanes';
import { spineGeometryOf } from './spineGeometryOf';
import { RUN_LANE_X_PX } from './spineLayout';
import { spineHeadOf } from './spineHeadOf';
import { spineKeyTargetOf } from './spineKeyTargetOf';
import type { SpineMenuWrap, SpineOpenParams, SpineRowData } from './spineTypes';
import { useSpineRowYs } from './useSpineRowYs';

export type RunSpineProps = {
  readonly label: string;
  readonly rows: ReadonlyArray<SpineRowData>;
  readonly openId: string | null;
  readonly onOpenChange: (params: SpineOpenParams) => void;
  readonly className?: string;
  readonly withMenu?: SpineMenuWrap;
};

type KeyDownParams = {
  readonly event: KeyboardEvent<HTMLUListElement>;
};

export const RunSpine = ({
  label,
  rows,
  openId,
  onOpenChange,
  className,
  withMenu,
}: RunSpineProps) => {
  const listRef = useRef<HTMLDivElement>(null);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const ids = useMemo(() => rows.map((row) => row.id), [rows]);
  const headIds = useMemo(
    () => rows.filter((row) => row.isMarker !== true).map((row) => row.id),
    [rows],
  );
  const layoutKey = `${ids.join('|')}#${openId ?? ''}`;
  const { ys, height } = useSpineRowYs({ listRef, ids, layoutKey });
  const paths = useMemo(() => {
    const nodes = rows.flatMap((row) => {
      const y = ys.get(row.id);
      return y === undefined
        ? []
        : [
            {
              id: row.id,
              lane: row.lane,
              parentId: row.parentId,
              state: row.state,
              isSettled: row.isSettled,
              ...(row.laneTone === undefined ? {} : { laneTone: row.laneTone }),
              y,
            },
          ];
    });
    return spineGeometryOf({ nodes, laneXs: RUN_LANE_X_PX });
  }, [rows, ys]);
  const tabStopId =
    currentId !== null && headIds.includes(currentId) ? currentId : (headIds[0] ?? null);

  useEscapeLayer(() => {
    const list = listRef.current;
    if (openId === null || list === null) {
      return;
    }
    const opened = spineHeadOf({ list, id: openId });
    const isFocusInside = list.contains(document.activeElement);
    onOpenChange({ id: null });
    if (opened !== null && isFocusInside) {
      opened.focus();
    }
  }, openId !== null);

  const handleKeyDown = ({ event }: KeyDownParams) => {
    const list = listRef.current;
    if (list === null) {
      return;
    }
    const target = event.target;
    if (!(target instanceof HTMLElement) || target.dataset.spineHead === undefined) {
      return;
    }
    const next = spineKeyTargetOf({
      key: event.key,
      index: headIds.indexOf(target.dataset.spineHead),
      count: headIds.length,
    });
    if (next === null) {
      return;
    }
    event.preventDefault();
    const nextId = headIds[next];
    if (nextId !== undefined) {
      spineHeadOf({ list, id: nextId })?.focus();
    }
  };

  return (
    <div ref={listRef} className={cn('relative', className)}>
      <SpineLanes paths={paths} height={height} />
      <ul
        aria-label={label}
        onKeyDown={(event) => handleKeyDown({ event })}
        className="flex flex-col gap-default"
      >
        {rows.map((row) => (
          <SpineRow
            key={row.id}
            {...row}
            {...(withMenu !== undefined && { withMenu })}
            isExpanded={openId === row.id}
            isCurrent={currentId === row.id}
            isTabStop={tabStopId === row.id}
            onToggle={({ id }) => onOpenChange({ id: openId === id ? null : id })}
            onFocusRow={({ id }) => setCurrentId(id)}
          />
        ))}
      </ul>
    </div>
  );
};
