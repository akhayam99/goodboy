import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import { registerEscapeLayer } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { announce } from '../../../shared/lib/announcer';
import { useAppStore } from '../../../store';
import { pinDragStore, type PinDragView } from './pinDragStore';
import { pinGeometryOf } from './pinGeometryOf';
import { pinTargetAt } from './pinTargetAt';
import { pinTargetsOf } from './pinTargetsOf';

const START_DISTANCE_PX = 4;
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

type BeginParams = SourceParams &
  PointParams & {
    readonly isKeyboard: boolean;
  };

type KeyParams = {
  readonly event: ReactKeyboardEvent<HTMLElement>;
};

type StepParams = {
  readonly by: number;
};

type FocusParams = {
  readonly sessionId: SessionId;
};

let stop: (() => void) | null = null;

const isInSidebar = ({ x, y }: PointParams): boolean => {
  const { sidebar } = pinGeometryOf();
  return (
    sidebar !== null &&
    x >= sidebar.x &&
    x <= sidebar.x + sidebar.width &&
    y >= sidebar.y &&
    y <= sidebar.y + sidebar.height
  );
};

type TargetsParams = {
  readonly view: PinDragView;
};

const targetsFor = ({ view }: TargetsParams) =>
  pinTargetsOf({
    sessionId: view.sessionId,
    title: view.title,
    isPinned: view.isPinned,
    geometry: pinGeometryOf(),
  });

const focusRow = ({ sessionId }: FocusParams): void => {
  requestAnimationFrame(() =>
    document.querySelector<HTMLElement>(`[data-row="${sessionId}"]`)?.focus(),
  );
};

const endDrag = (): void => {
  stop?.();
  stop = null;
  pinDragStore.set({ view: null });
};

const cancel = (): void => {
  const view = pinDragStore.get();
  if (view === null) {
    return;
  }
  endDrag();
  if (view.isKeyboard) {
    announce({ message: 'Move cancelled.' });
    focusRow({ sessionId: view.sessionId });
  }
};

const dropPin = (): void => {
  const view = pinDragStore.get();
  if (view === null) {
    return;
  }
  const { hover, sessionId } = view;
  if (hover === null) {
    cancel();
    return;
  }
  endDrag();
  void useAppStore
    .getState()
    .dragSessionPin({
      sessionId,
      target:
        hover.kind === 'unpin' ? { kind: 'unpin' } : { kind: 'place', beforeId: hover.beforeId },
    })
    .then(() => {
      if (view.isKeyboard) {
        focusRow({ sessionId });
      }
    });
};

const step = ({ by }: StepParams): void => {
  const view = pinDragStore.get();
  if (view === null) {
    return;
  }
  const targets = targetsFor({ view });
  if (targets.length === 0) {
    pinDragStore.set({ view: { ...view, targets, hover: null } });
    return;
  }
  const at = targets.findIndex((target) => target.id === view.hover?.id);
  const next =
    at === -1
      ? targets[by > 0 ? 0 : targets.length - 1]
      : targets[(at + by + targets.length) % targets.length];
  if (next === undefined) {
    return;
  }
  pinDragStore.set({ view: { ...view, targets, hover: next } });
  announce({
    message: `${next.words}. ${targets.indexOf(next) + 1} of ${targets.length}.`,
  });
};

const key = ({ event }: KeyParams): boolean => {
  const view = pinDragStore.get();
  if (view === null || !view.isKeyboard) {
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

const begin = ({ sessionId, title, isPinned, x, y, isKeyboard }: BeginParams): void => {
  if (stop !== null) {
    return;
  }
  const listeners = new AbortController();
  const releaseEscape = isKeyboard ? registerEscapeLayer(() => cancel()) : null;
  if (isKeyboard) {
    window.addEventListener('blur', () => cancel(), { signal: listeners.signal });
  }
  stop = () => {
    listeners.abort();
    releaseEscape?.();
  };
  const view: PinDragView = {
    sessionId,
    title,
    isPinned,
    isKeyboard,
    isInSidebar: isKeyboard || isInSidebar({ x, y }),
    x,
    y,
    targets: [],
    hover: null,
  };
  pinDragStore.set({ view: { ...view, targets: targetsFor({ view }) } });
  if (isKeyboard) {
    announce({
      message: `${title} lifted. Arrows to choose a place, Enter to drop, Escape to cancel.`,
    });
  }
};

const move = ({ x, y }: PointParams): void => {
  const view = pinDragStore.get();
  if (view === null || view.isKeyboard) {
    return;
  }
  const isHere = isInSidebar({ x, y });
  const targets = isHere ? targetsFor({ view }) : [];
  pinDragStore.set({
    view: { ...view, x, y, isInSidebar: isHere, targets, hover: pinTargetAt({ targets, x, y }) },
  });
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
  let isActive = false;
  const listeners = new AbortController();
  window.addEventListener(
    'pointermove',
    (next) => {
      if (!isActive) {
        if (Math.hypot(next.clientX - start.x, next.clientY - start.y) < START_DISTANCE_PX) {
          return;
        }
        isActive = true;
        begin({ sessionId, title, isPinned, ...start, isKeyboard: false });
      }
      move({ x: next.clientX, y: next.clientY });
    },
    { signal: listeners.signal, capture: true },
  );
  const release = (): void => {
    listeners.abort();
    if (!isActive) {
      return;
    }
    if (pinDragStore.get()?.isInSidebar === true) {
      suppressNextClick();
      dropPin();
      return;
    }
    endDrag();
  };
  window.addEventListener('pointerup', release, { signal: listeners.signal, capture: true });
  window.addEventListener(
    'pointercancel',
    () => {
      listeners.abort();
      cancel();
    },
    { signal: listeners.signal, capture: true },
  );
};

const lift = ({ sessionId, title, isPinned }: SourceParams): void => {
  begin({ sessionId, title, isPinned, x: 0, y: 0, isKeyboard: true });
};

export const pinDrag = { press, lift, key, cancel, isInSidebar };
