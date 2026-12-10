import { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../cn';
import { DROP_CHIP_SURFACE } from '../dropChipSurface';
import { paneDragStore } from './paneDragStore';
import { paneDropRegistry } from './paneDropTarget';
import { paneHalfOf } from './paneHalfOf';
import type { PaneRect, PaneSide } from './paneTree';

const SIDES: ReadonlyArray<{ readonly side: PaneSide; readonly name: string }> = [
  { side: 'left', name: 'Left' },
  { side: 'right', name: 'Right' },
  { side: 'top', name: 'Above' },
  { side: 'bottom', name: 'Below' },
];

const INSET_PX = 5;

type InsetParams = {
  readonly rect: PaneRect;
};

const insetOf = ({ rect }: InsetParams): PaneRect => ({
  x: rect.x + INSET_PX,
  y: rect.y + INSET_PX,
  width: Math.max(0, rect.width - INSET_PX * 2),
  height: Math.max(0, rect.height - INSET_PX * 2),
});

type StyleParams = {
  readonly rect: PaneRect;
};

const styleOf = ({ rect }: StyleParams) => ({
  left: rect.x,
  top: rect.y,
  width: rect.width,
  height: rect.height,
});

export const PaneDropGhost = () => {
  const view = useSyncExternalStore(
    (listener) => paneDragStore.subscribe({ listener }),
    paneDragStore.get,
  );
  if (view === null) {
    return null;
  }
  const { zone } = view;
  const anchorId = zone === null ? null : zone.kind === 'swap' ? zone.targetId : zone.anchorId;
  const cell =
    anchorId === null
      ? null
      : (paneDropRegistry
          .current()
          ?.cells()
          .find((candidate) => candidate.id === anchorId) ?? null);
  const isRefused = zone !== null && view.label === null;
  const message = view.label ?? view.sentence;
  return createPortal(
    <div data-pane-drop="" className="pointer-events-none fixed inset-0 z-drag">
      {view.stage === null ? null : (
        <div
          data-pane-veil=""
          style={styleOf({ rect: view.stage })}
          className="absolute bg-foreground/5"
        />
      )}
      {cell === null
        ? null
        : SIDES.map(({ side, name }) => (
            <div
              key={side}
              data-pane-quiet={side}
              style={styleOf({ rect: insetOf({ rect: paneHalfOf({ rect: cell.rect, side }) }) })}
              className="drop-zone absolute flex items-center justify-center text-meta text-faint-foreground"
            >
              {name}
            </div>
          ))}
      {zone === null ? null : (
        <div
          data-pane-ghost={zone.kind}
          data-pane-refused={isRefused ? '' : undefined}
          style={styleOf({ rect: insetOf({ rect: zone.rect }) })}
          className={cn(
            'absolute flex items-center justify-center',
            isRefused ? 'drop-zone bg-background/80' : 'drop-ghost',
          )}
        >
          {message === null ? null : (
            <div
              data-pane-chip=""
              className={cn(
                DROP_CHIP_SURFACE,
                'flex max-w-[80%] flex-col items-center gap-1 rounded-lg px-3 py-2 text-center',
              )}
            >
              <span className="max-w-full truncate text-ui text-foreground">{view.title}</span>
              <span className="text-meta text-muted-foreground">{message}</span>
            </div>
          )}
        </div>
      )}
      {zone === null ? (
        <div
          data-pane-follow=""
          style={{ left: view.x + 18, top: view.y + 34 }}
          className={cn(
            DROP_CHIP_SURFACE,
            'absolute max-w-60 truncate rounded-lg px-3 py-1 text-meta text-foreground',
          )}
        >
          {view.title}
        </div>
      ) : null}
      <p data-pane-status="" role="status" aria-live="polite" className="sr-only">
        {message ?? view.title}
      </p>
    </div>,
    document.body,
  );
};
