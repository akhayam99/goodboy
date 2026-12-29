import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import { registerEscapeLayer, type PaneDrag } from '@goodboy/ui';
import {
  createDragPoint,
  dragEdgeScroll,
  rowLiftOf,
  rowsMakeRoom,
  type RowsRoom,
} from '@goodboy/ui/row-drag';
import type { SessionId } from '@goodboy/types';
import { announce } from '../../../shared/lib/announcer';
import { useAppStore } from '../../../store';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import { pinDragStore } from './pinDragStore';
import type { PinDropTarget } from './pinDropTarget';
import { pinGeometryOf } from './pinGeometryOf';
import { pinTargetAt } from './pinTargetAt';
import { pinTargetsOf } from './pinTargetsOf';

const START_DISTANCE_PX = 4;
const TOUCH_HOLD_MS = 400;
const MOVING_ROWS = '[data-sidebar-section] [data-shell-rail-item], [data-sidebar-heading]';
const STEP_KEYS: Readonly<Record<string, number>> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

type SourceParams = {
  readonly sessionId: SessionId;
  readonly title: string;
  readonly isPinned: boolean;
};

type PressParams = SourceParams & {
  readonly event: ReactPointerEvent<HTMLElement>;
};

type PointParams = {
  readonly x: number;
  readonly y: number;
};

type BeginParams = SourceParams & {
  readonly point: PointParams | null;
};

type KeyParams = {
  readonly event: ReactKeyboardEvent<HTMLElement>;
};

type StepParams = {
  readonly by: number;
};

type RowParams = {
  readonly sessionId: SessionId;
};

type SettleParams = {
  readonly hover: PinDropTarget | null;
  readonly write: (() => Promise<boolean>) | null;
};

type BindParams = {
  readonly pane: PaneDrag;
};

type DropParams = {
  readonly sessionId: SessionId;
  readonly hover: PinDropTarget;
};

type Pending = {
  isFlown: boolean;
  isWritten: boolean;
};

const point = createDragPoint();

let stop: (() => void) | null = null;
let pane: PaneDrag | null = null;
let room: RowsRoom | null = null;
let pending: Pending | null = null;

const railOf = (): HTMLElement | null => document.querySelector<HTMLElement>('[data-shell-rail]');

const sidebarRowOf = ({ sessionId }: RowParams): HTMLElement | null =>
  document.querySelector<HTMLElement>(`[data-row="${sessionId}"]`);

const isInSidebar = ({ x, y }: PointParams): boolean => {
  const box = railOf()?.getBoundingClientRect();
  return box !== undefined && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
};

const homeBeforeIdOf = ({ sessionId }: RowParams): SessionId | null => {
  const rows = Array.from(document.querySelectorAll('[data-session-row="pinned"]')).map((row) =>
    row.getAttribute('data-row'),
  );
  const nextId = rows[rows.indexOf(sessionId) + 1];
  return pinGeometryOf({ sessionId })?.otherIds.find((id) => id === nextId) ?? null;
};

const focusRow = ({ sessionId }: RowParams): void => {
  requestAnimationFrame(() => sidebarRowOf({ sessionId })?.focus());
};

const endDrag = (): void => {
  stop?.();
  stop = null;
  pending = null;
  pinDragStore.set({ view: null });
  const last = room;
  room = null;
  requestAnimationFrame(() => last?.release());
};

const endWhenDone = (): void => {
  if (pending !== null && pending.isFlown && pending.isWritten) {
    endDrag();
  }
};

const settleDrag = ({ hover, write }: SettleParams): void => {
  const view = pinDragStore.get();
  if (view === null) {
    return;
  }
  stop?.();
  const own: Pending = {
    isFlown: view.lift === null || !view.isInSidebar,
    isWritten: write === null,
  };
  pending = own;
  pinDragStore.set({ view: { ...view, hover, isOffPlace: false, isSettling: true } });
  endWhenDone();
  void write?.().then((isKept) => {
    if (pending !== own) {
      return;
    }
    own.isWritten = true;
    const held = pinDragStore.get();
    if (!isKept && held !== null && held.hover !== null) {
      own.isFlown = held.lift === null;
      pinDragStore.set({ view: { ...held, hover: null } });
    }
    endWhenDone();
    if (view.isKeyboard) {
      focusRow({ sessionId: view.sessionId });
    }
  });
};

const landed = (): void => {
  if (pending !== null) {
    pending.isFlown = true;
    endWhenDone();
  }
};

const cancel = (): void => {
  const view = pinDragStore.get();
  if (view === null || view.isSettling) {
    return;
  }
  settleDrag({ hover: null, write: null });
  if (view.isKeyboard) {
    announce({ message: 'Move cancelled.' });
    focusRow({ sessionId: view.sessionId });
  }
};

const writeDrop = async ({ sessionId, hover }: DropParams): Promise<boolean> => {
  const before = useAppStore.getState().sessionPins;
  await useAppStore.getState().dragSessionPin({
    sessionId,
    target:
      hover.kind === 'unpin' ? { kind: 'unpin' } : { kind: 'place', beforeId: hover.beforeId },
  });
  return useAppStore.getState().sessionPins !== before;
};

const dropPin = (): void => {
  const view = pinDragStore.get();
  if (view === null || view.isSettling) {
    return;
  }
  const { hover, sessionId } = view;
  const isGone = sessionById(useAppStore.getState().sessions, sessionId) === undefined;
  if (hover === null || isGone) {
    cancel();
    return;
  }
  settleDrag({ hover, write: () => writeDrop({ sessionId, hover }) });
};

const step = ({ by }: StepParams): void => {
  const view = pinDragStore.get();
  if (view === null) {
    return;
  }
  const otherIds = pinGeometryOf({ sessionId: view.sessionId })?.otherIds ?? [];
  const targets = pinTargetsOf({ ...view, otherIds });
  const at = targets.findIndex((target) => target.id === view.hover?.id);
  const next =
    at === -1
      ? targets[by > 0 ? 0 : targets.length - 1]
      : targets[(at + by + targets.length) % targets.length];
  if (next === undefined) {
    return;
  }
  pinDragStore.set({ view: { ...view, hover: next } });
  focusRow({ sessionId: view.sessionId });
  announce({
    message: `${next.words}. ${targets.indexOf(next) + 1} of ${targets.length}.`,
  });
};

const key = ({ event }: KeyParams): boolean => {
  const view = pinDragStore.get();
  if (view === null || !view.isKeyboard || view.isSettling) {
    return false;
  }
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    event.stopPropagation();
    dropPin();
    return true;
  }
  const by = event.key === 'Tab' ? (event.shiftKey ? -1 : 1) : STEP_KEYS[event.key];
  if (by === undefined) {
    return false;
  }
  event.preventDefault();
  event.stopPropagation();
  step({ by });
  return true;
};

const follow = (): void => {
  const view = pinDragStore.get();
  if (view === null || view.lift === null || view.isSettling) {
    return;
  }
  const at = point.get();
  const isHere = isInSidebar(at);
  const { rect, grab } = view.lift;
  const middle = at.y - grab.y + rect.height / 2;
  const isAwayFromHome = Math.abs(at.y - grab.y - rect.y) >= rect.height / 2;
  const geometry = isHere && isAwayFromHome ? pinGeometryOf({ sessionId: view.sessionId }) : null;
  const { hover, isOffPlace } =
    geometry === null
      ? { hover: null, isOffPlace: false }
      : pinTargetAt({ view, geometry, middle });
  if (
    view.isInSidebar === isHere &&
    view.isOffPlace === isOffPlace &&
    view.hover?.id === hover?.id
  ) {
    return;
  }
  pinDragStore.set({ view: { ...view, isInSidebar: isHere, isOffPlace, hover } });
};

const begin = ({ sessionId, title, isPinned, point: start }: BeginParams): void => {
  const rail = railOf();
  const row = sidebarRowOf({ sessionId });
  if (stop !== null || rail === null || row === null) {
    return;
  }
  const isKeyboard = start === null;
  const listeners = new AbortController();
  const releases = isKeyboard
    ? [registerEscapeLayer(() => cancel())]
    : [dragEdgeScroll({ root: rail, point, onScroll: follow })];
  if (isKeyboard) {
    window.addEventListener('blur', () => cancel(), { signal: listeners.signal });
  }
  stop = () => {
    listeners.abort();
    releases.splice(0).forEach((release) => release());
  };
  room?.release();
  room = rowsMakeRoom({ root: rail, selector: MOVING_ROWS });
  if (start !== null) {
    point.set({ point: start });
  }
  pinDragStore.set({
    view: {
      sessionId,
      title,
      isPinned,
      homeBeforeId: isPinned ? homeBeforeIdOf({ sessionId }) : null,
      isKeyboard,
      isInSidebar: true,
      isOffPlace: false,
      isSettling: false,
      lift: start === null ? null : rowLiftOf({ element: row, point: start }),
      hover: null,
    },
  });
  if (isKeyboard) {
    announce({
      message: `${title} lifted. Arrows to choose a place, Enter to drop, Escape to cancel.`,
    });
  }
};

const suppressNextClick = (): void => {
  const listener = new AbortController();
  window.addEventListener(
    'click',
    (event) => {
      event.stopPropagation();
      event.preventDefault();
    },
    { capture: true, once: true, signal: listener.signal },
  );
  setTimeout(() => listener.abort(), 0);
};

const press = ({ event, sessionId, title, isPinned }: PressParams): void => {
  if (event.button !== 0 || stop !== null) {
    return;
  }
  const start = { x: event.clientX, y: event.clientY };
  const isTouch = event.pointerType === 'touch';
  let isActive = false;
  const listeners = new AbortController();
  const options = { signal: listeners.signal, capture: true } as const;
  const lifted = (): void => {
    isActive = true;
    begin({ sessionId, title, isPinned, point: start });
  };
  const hold = isTouch ? setTimeout(lifted, TOUCH_HOLD_MS) : null;
  const finish = (): void => {
    listeners.abort();
    if (hold !== null) {
      clearTimeout(hold);
    }
  };
  window.addEventListener(
    'pointermove',
    (next) => {
      if (next.buttons === 0) {
        finish();
        cancel();
        return;
      }
      if (!isActive) {
        if (Math.hypot(next.clientX - start.x, next.clientY - start.y) < START_DISTANCE_PX) {
          return;
        }
        if (isTouch) {
          finish();
          return;
        }
        lifted();
      }
      point.set({ point: { x: next.clientX, y: next.clientY } });
      follow();
    },
    options,
  );
  window.addEventListener(
    'pointerup',
    () => {
      finish();
      if (!isActive) {
        return;
      }
      suppressNextClick();
      if (pinDragStore.get()?.isInSidebar === true) {
        dropPin();
        return;
      }
      endDrag();
    },
    options,
  );
  window.addEventListener(
    'pointercancel',
    () => {
      finish();
      cancel();
    },
    options,
  );
  if (isTouch) {
    ['touchmove', 'contextmenu'].forEach((type) =>
      window.addEventListener(
        type,
        (native) => {
          if (isActive) {
            native.preventDefault();
            native.stopImmediatePropagation();
          }
        },
        { ...options, passive: false },
      ),
    );
  }
  const holder = railOf();
  pane?.start({
    event,
    id: sessionId,
    title,
    ...(holder !== null && { holder }),
    canStart: () => isActive,
    isYielded: isInSidebar,
    onFinish: cancel,
  });
};

const lift = ({ sessionId, title, isPinned }: SourceParams): void => {
  begin({ sessionId, title, isPinned, point: null });
};

const bindPane = ({ pane: next }: BindParams): (() => void) => {
  pane = next;
  return () => {
    pane = null;
    if (pinDragStore.get() !== null) {
      endDrag();
    }
  };
};

export const pinDrag = { press, lift, key, landed, bindPane, point };
