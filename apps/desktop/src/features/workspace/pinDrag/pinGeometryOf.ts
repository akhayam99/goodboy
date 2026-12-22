import type { PaneRect } from '@goodboy/ui';
import { brandId, type SessionId } from '@goodboy/types';

export type PinRow = {
  readonly id: SessionId;
  readonly rect: PaneRect;
};

export type PinGeometry = {
  readonly sidebar: PaneRect | null;
  readonly pinned: PaneRect | null;
  readonly rows: ReadonlyArray<PinRow>;
  readonly sessions: PaneRect | null;
};

type RectOfParams = {
  readonly element: Element | null;
};

const pinRectOf = ({ element }: RectOfParams): PaneRect | null => {
  if (element === null) {
    return null;
  }
  const { x, y, width, height } = element.getBoundingClientRect();
  return { x, y, width, height };
};

export const pinGeometryOf = (): PinGeometry => {
  const pinnedElement = document.querySelector('[data-sidebar-section="Pinned"]');
  const rows =
    pinnedElement === null
      ? []
      : Array.from(
          pinnedElement.querySelectorAll<HTMLElement>('[data-session-row="pinned"]'),
        ).flatMap((element): ReadonlyArray<PinRow> => {
          const id = element.getAttribute('data-row');
          const rect = pinRectOf({ element });
          return id === null || rect === null
            ? []
            : [{ id: brandId<SessionId>({ value: id }), rect }];
        });
  return {
    sidebar: pinRectOf({ element: document.querySelector('[data-shell-rail]') }),
    pinned: pinRectOf({ element: pinnedElement }),
    rows,
    sessions: pinRectOf({ element: document.querySelector('[data-sidebar-section="Sessions"]') }),
  };
};
