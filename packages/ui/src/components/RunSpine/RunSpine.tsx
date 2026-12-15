import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { cn } from '../../cn';
import { useEscapeLayer } from '../../useEscapeLayer';
import { SpineRow } from './SpineRow';
import { SPINE_GUTTER_PX, SPINE_STROKE_PX } from './spineLayout';
import { spineGeometryOf } from './spineGeometryOf';
import { spineKeyTargetOf } from './spineKeyTargetOf';
import type { SpineOpenParams, SpineRowData } from './spineTypes';
import { useSpineRowYs } from './useSpineRowYs';

export type RunSpineProps = {
  readonly label: string;
  readonly rows: ReadonlyArray<SpineRowData>;
  readonly openId: string | null;
  readonly onOpenChange: (params: SpineOpenParams) => void;
  readonly className?: string;
};

type HeadParams = {
  readonly list: HTMLElement;
  readonly id: string;
};

type KeyDownParams = {
  readonly event: KeyboardEvent<HTMLUListElement>;
};

const spineHeadOf = ({ list, id }: HeadParams) =>
  Array.from(list.querySelectorAll<HTMLElement>('[data-spine-head]')).find(
    (head) => head.dataset.spineHead === id,
  ) ?? null;

export const RunSpine = ({ label, rows, openId, onOpenChange, className }: RunSpineProps) => {
  const listRef = useRef<HTMLDivElement>(null);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const ids = useMemo(() => rows.map((row) => row.id), [rows]);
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
              y,
            },
          ];
    });
    return spineGeometryOf({ nodes });
  }, [rows, ys]);
  const tabStopId = currentId !== null && ids.includes(currentId) ? currentId : (ids[0] ?? null);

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
      index: ids.indexOf(target.dataset.spineHead),
      count: ids.length,
    });
    if (next === null) {
      return;
    }
    event.preventDefault();
    const nextId = ids[next];
    if (nextId !== undefined) {
      spineHeadOf({ list, id: nextId })?.focus();
    }
  };

  return (
    <div ref={listRef} className={cn('relative', className)}>
      <svg
        aria-hidden
        data-spine-lanes=""
        width={SPINE_GUTTER_PX}
        height={height}
        className="pointer-events-none absolute left-0 top-0 overflow-visible"
      >
        {paths.map((path) => (
          <path
            key={path.key}
            data-spine-path={path.kind}
            data-spine-merged={path.isMerged}
            d={path.d}
            fill="none"
            strokeWidth={SPINE_STROKE_PX}
            strokeLinecap="round"
            strokeDasharray={path.isDashed ? '3 3' : undefined}
            className={path.kind === 'trunk' ? 'stroke-border-strong' : 'stroke-faint-foreground'}
          />
        ))}
      </svg>
      <ul
        aria-label={label}
        onKeyDown={(event) => handleKeyDown({ event })}
        className="flex flex-col"
      >
        {rows.map((row) => (
          <SpineRow
            key={row.id}
            {...row}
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
