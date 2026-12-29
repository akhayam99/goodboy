import { brandId, type SessionId } from '@goodboy/types';

type Params = {
  readonly sessionId: SessionId;
};

export type PinGeometry = {
  readonly otherIds: ReadonlyArray<SessionId>;
  readonly pinnedTop: number;
  readonly pinnedBottom: number;
  readonly listTop: number;
  readonly pitch: number;
  readonly rowHeight: number;
  readonly sessionsBottom: number;
};

const ROW_GAP_PX = 2;
const ROW_HEIGHT_PX = 32;

export const pinGeometryOf = ({ sessionId }: Params): PinGeometry | null => {
  const pinned = document.querySelector('[data-sidebar-section="Pinned"]');
  const viewport = pinned?.querySelector('[data-scroll-viewport]') ?? null;
  const sessions = document.querySelector('[data-sidebar-section="Sessions"]');
  if (pinned === null || viewport === null) {
    return null;
  }
  const otherIds = Array.from(pinned.querySelectorAll('[data-session-row="pinned"]')).flatMap(
    (element) => {
      const id = element.getAttribute('data-row');
      return id === null || id === sessionId ? [] : [brandId<SessionId>({ value: id })];
    },
  );
  const row = pinned.querySelector('[data-session-row="pinned"], [data-pin-empty]');
  const rowHeight = row?.getBoundingClientRect().height ?? ROW_HEIGHT_PX;
  const pitch = rowHeight + ROW_GAP_PX;
  const { top } = viewport.getBoundingClientRect();
  const cap = Number.parseFloat(getComputedStyle(viewport).maxHeight);
  const listHeight = (otherIds.length + 1) * pitch;
  return {
    otherIds,
    pinnedTop: pinned.getBoundingClientRect().top,
    pinnedBottom: top + (Number.isNaN(cap) ? listHeight : Math.min(cap, listHeight)),
    listTop: top - viewport.scrollTop,
    pitch,
    rowHeight,
    sessionsBottom: sessions?.getBoundingClientRect().bottom ?? 0,
  };
};
