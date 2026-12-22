import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { cn } from '../../cn';
import { useEscapeLayer } from '../../useEscapeLayer';
import { SpineDayRule } from './SpineDayRule';
import { SpineFactRow } from './SpineFactRow';
import { SpineLanes } from './SpineLanes';
import { SpineRunHead } from './SpineRunHead';
import { spineGeometryOf } from './spineGeometryOf';
import { spineHeadOf } from './spineHeadOf';
import { spineKeyTargetOf } from './spineKeyTargetOf';
import type { ActivitySpineItem } from './activityTypes';
import type { SpineIdParams, SpineMenuWrap, SpineNode } from './spineTypes';
import { useSpineRowYs } from './useSpineRowYs';

export type ActivitySpineProps = {
  readonly label: string;
  readonly items: ReadonlyArray<ActivitySpineItem>;
  readonly openIds: ReadonlyArray<string>;
  readonly onToggle: (params: SpineIdParams) => void;
  readonly className?: string;
  readonly withMenu?: SpineMenuWrap;
};

type NodesParams = {
  readonly items: ReadonlyArray<ActivitySpineItem>;
  readonly openIds: ReadonlyArray<string>;
};

type KeyDownParams = {
  readonly event: KeyboardEvent<HTMLUListElement>;
};

const nodesOf = ({ items, openIds }: NodesParams): ReadonlyArray<SpineNode> =>
  items.flatMap((item): ReadonlyArray<SpineNode> => {
    if (item.kind === 'day') {
      return [];
    }
    if (item.kind === 'fact') {
      return [{ id: item.id, lane: 0, parentId: null, state: 'done', isSettled: true }];
    }
    const head: SpineNode = {
      id: item.id,
      lane: 0,
      parentId: null,
      state: item.state,
      isSettled: true,
    };
    if (!openIds.includes(item.id)) {
      return [head];
    }
    return [
      head,
      ...item.events.map((event): SpineNode => ({
        id: event.id,
        lane: 1,
        parentId: item.id,
        state: 'done',
        isSettled: true,
        isRunLane: true,
        ...(item.laneTone === undefined ? {} : { laneTone: item.laneTone }),
      })),
    ];
  });

export const ActivitySpine = ({
  label,
  items,
  openIds,
  onToggle,
  className,
  withMenu,
}: ActivitySpineProps) => {
  const listRef = useRef<HTMLDivElement>(null);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const nodes = useMemo(() => nodesOf({ items, openIds }), [items, openIds]);
  const nodeIds = useMemo(() => nodes.map((node) => node.id), [nodes]);
  const runIds = useMemo(
    () => items.flatMap((item) => (item.kind === 'run' ? [item.id] : [])),
    [items],
  );
  const { ys, height } = useSpineRowYs({
    listRef,
    ids: nodeIds,
    layoutKey: `${nodeIds.join('|')}#${openIds.join('|')}`,
  });
  const paths = useMemo(
    () =>
      spineGeometryOf({
        nodes: nodes.flatMap((node) => {
          const y = ys.get(node.id);
          return y === undefined ? [] : [{ ...node, y }];
        }),
      }),
    [nodes, ys],
  );
  const tabStopId =
    currentId !== null && runIds.includes(currentId) ? currentId : (runIds[0] ?? null);

  useEscapeLayer(() => {
    const list = listRef.current;
    const active = document.activeElement;
    if (list === null || !(active instanceof HTMLElement) || !list.contains(active)) {
      return;
    }
    const runId = active.closest<HTMLElement>('[data-spine-run]')?.dataset.spineRun;
    if (runId === undefined || !openIds.includes(runId)) {
      return;
    }
    onToggle({ id: runId });
    spineHeadOf({ list, id: runId })?.focus();
  }, openIds.length > 0);

  const handleKeyDown = ({ event }: KeyDownParams) => {
    const list = listRef.current;
    const target = event.target;
    if (
      list === null ||
      !(target instanceof HTMLElement) ||
      target.dataset.spineHead === undefined
    ) {
      return;
    }
    const next = spineKeyTargetOf({
      key: event.key,
      index: runIds.indexOf(target.dataset.spineHead),
      count: runIds.length,
    });
    const nextId = next === null ? undefined : runIds[next];
    if (nextId === undefined) {
      return;
    }
    event.preventDefault();
    spineHeadOf({ list, id: nextId })?.focus();
  };

  return (
    <div ref={listRef} className={cn('relative', className)}>
      <SpineLanes paths={paths} height={height} />
      <ul
        aria-label={label}
        onKeyDown={(event) => handleKeyDown({ event })}
        className="relative flex flex-col"
      >
        {items.map((item) => {
          if (item.kind === 'day') {
            return <SpineDayRule key={item.id} label={item.label} />;
          }
          if (item.kind === 'fact') {
            return <SpineFactRow key={item.id} {...item} />;
          }
          return (
            <SpineRunHead
              key={item.id}
              {...item}
              {...(withMenu !== undefined && { withMenu })}
              isExpanded={openIds.includes(item.id)}
              isCurrent={currentId === item.id}
              isTabStop={tabStopId === item.id}
              onToggle={onToggle}
              onFocusRow={({ id }) => setCurrentId(id)}
            />
          );
        })}
      </ul>
    </div>
  );
};
