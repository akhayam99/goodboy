import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from 'react';
import { cn } from '../cn';
import { DockCellContext } from '../dockCellContext';
import { DockDragContext } from '../dockDragContext';
import { DOCK_BOTTOM_HEIGHT_PX } from '../dockGridCap';
import type { DockBottomSpec } from '../dockGridSpec';
import { SHELL_GUTTER_PX } from '../frameGeometry';
import type { DockMoves } from '../useDockMoves';
import { SplitHandle } from './SplitHandle';

type Props = {
  readonly spec: DockBottomSpec;
  readonly cell: ReactNode;
  readonly moves: DockMoves;
  readonly rootRef: RefObject<HTMLElement | null>;
  readonly focus: string;
  readonly onFocus: (params: FocusParams) => void;
  readonly isParked: boolean;
  readonly coveringKey: string | null;
};

type FocusParams = {
  readonly key: string;
};

type ClampParams = {
  readonly value: number;
  readonly room: number | null;
};

const heightClampOf = ({ value, room }: ClampParams): number => {
  const max =
    room === null
      ? Number.POSITIVE_INFINITY
      : Math.max(DOCK_BOTTOM_HEIGHT_PX.min, room - DOCK_BOTTOM_HEIGHT_PX.pageMin - SHELL_GUTTER_PX);
  return Math.round(Math.max(DOCK_BOTTOM_HEIGHT_PX.min, Math.min(max, value)));
};

export const DockBottom = ({
  spec,
  cell,
  moves,
  rootRef,
  focus,
  onFocus,
  isParked,
  coveringKey,
}: Props) => {
  const isCovering = coveringKey !== null;
  const { drag, sources } = moves;
  const view = useSyncExternalStore(
    (listener) => drag.store.subscribe({ listener }),
    drag.store.get,
  );
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [room, setRoom] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  useEffect(() => {
    const node = rootRef.current;
    if (node === null || typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(() => setRoom(node.getBoundingClientRect().height));
    observer.observe(node);
    return () => observer.disconnect();
  }, [rootRef]);
  const hovered = view?.zones.find((zone) => zone.id === view.hoverId) ?? null;
  const isPreview =
    hovered !== null &&
    hovered.scope === 'foot' &&
    hovered.target.at === 'bottom' &&
    !spec.cells.some((candidate) => candidate.key === view?.key);
  const previewIndex = isPreview && hovered.target.at === 'bottom' ? hovered.target.index : null;
  const count = spec.cells.length;
  const isShown = count > 0 || previewIndex !== null;
  const height = heightClampOf({ value: spec.height ?? DOCK_BOTTOM_HEIGHT_PX.fallback, room });
  const slots: ReadonlyArray<string | null> =
    previewIndex === null
      ? spec.cells.map((candidate) => candidate.key)
      : [
          ...spec.cells.slice(0, previewIndex).map((candidate) => candidate.key),
          null,
          ...spec.cells.slice(previewIndex).map((candidate) => candidate.key),
        ];
  return (
    <div
      ref={wrapRef}
      data-dock-foot=""
      data-dock-foot-open={isShown ? '' : undefined}
      style={isCovering ? undefined : { height: isShown ? height + SHELL_GUTTER_PX : 0 }}
      aria-hidden={isParked ? true : undefined}
      data-dock-foot-parked={isParked ? '' : undefined}
      data-dock-foot-covering={isCovering ? '' : undefined}
      className={cn(
        'flex min-w-0 flex-col overflow-hidden',
        isCovering ? 'absolute inset-0 z-30 bg-background' : 'col-start-1 row-start-2',
        isParked && 'invisible',
        !isDragging && !isCovering && 'motion-safe:transition-[height] motion-safe:duration-quick',
      )}
    >
      <div className="flex h-3 shrink-0 items-center">
        {isShown && previewIndex === null && count > 0 && !isCovering ? (
          <SplitHandle
            side="bottom"
            value={height}
            min={DOCK_BOTTOM_HEIGHT_PX.min}
            max={heightClampOf({
              value: Number.POSITIVE_INFINITY,
              room: room ?? window.innerHeight,
            })}
            ariaLabel="Resize bottom panels"
            onActivityChange={(activity) => setIsDragging(activity === 'drag')}
            onChange={(size) => {
              wrapRef.current?.style.setProperty('height', `${size + SHELL_GUTTER_PX}px`);
            }}
            onCommit={(size) => {
              spec.onResize?.({ height: heightClampOf({ value: size, room }) });
            }}
            onReset={() => spec.onResize?.({ height: DOCK_BOTTOM_HEIGHT_PX.fallback })}
          />
        ) : null}
      </div>
      <div className="relative flex min-h-0 flex-1 gap-default">
        {slots.map((key, at) => {
          if (key === null) {
            return (
              <div
                key="preview"
                data-dock-foot-ghost=""
                className="min-w-0 flex-1 rounded-frame border border-dashed border-primary-edge bg-primary-wash motion-safe:transition-[flex-grow] motion-safe:duration-quick"
              />
            );
          }
          const isFocused = focus === key;
          const isLifted = drag.liftedKey === key;
          return (
            <div
              key={key}
              data-dock-bottom-pane={key}
              data-dock-focus={key}
              data-dock-index={at}
              data-panel-focused={isFocused ? '' : undefined}
              data-dock-lifted={isLifted ? '' : undefined}
              tabIndex={-1}
              onFocusCapture={() => onFocus({ key })}
              onPointerDownCapture={() => onFocus({ key })}
              className={cn(
                'relative flex min-h-0 min-w-0 flex-1 flex-col overflow-clip rounded-frame border bg-drawer focus-visible:outline-none',
                isFocused && !isLifted ? 'border-focus-ring' : 'border-frame-edge',
                isLifted && 'opacity-30',
                isCovering &&
                  key !== coveringKey &&
                  'pointer-events-none invisible absolute inset-0',
              )}
            >
              <DockDragContext.Provider value={sources.get(key) ?? null}>
                <DockCellContext.Provider value={key}>{cell}</DockCellContext.Provider>
              </DockDragContext.Provider>
            </div>
          );
        })}
      </div>
    </div>
  );
};
