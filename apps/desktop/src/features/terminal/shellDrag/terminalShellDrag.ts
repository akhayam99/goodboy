import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import { registerEscapeLayer, type PaneRect } from '@goodboy/ui';
import { announce } from '../../../shared/lib/announcer';
import type { TerminalTab, TerminalTabId } from '../../../shared/types/terminal';
import type { TerminalPanelKey } from '../../../store/slices/drawer/state';
import { moveTerminalShell } from './moveTerminalShell';
import { terminalShellDragStore, type TerminalShellDragView } from './terminalShellDragStore';
import type { TerminalShellDropTarget } from './terminalShellDropTarget';
import { terminalShellGeometryOf } from './terminalShellGeometryOf';
import { terminalShellLandingOf } from './terminalShellLandingOf';
import { terminalShellTargetAt } from './terminalShellTargetAt';
import { terminalShellTargetsOf } from './terminalShellTargetsOf';

const START_DISTANCE_PX = 4;
const TEAR_DISTANCE_PX = 12;
const PREVIEW_DELAY_MS = 80;
const STEP_KEYS: Readonly<Record<string, number>> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

type SourceParams = {
  readonly tab: TerminalTab;
  readonly panelKey: TerminalPanelKey;
  readonly known: ReadonlyArray<TerminalTabId>;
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

type MoveParams = PointParams;

type TearParams = PointParams & {
  readonly head: PaneRect | null;
};

type HoverParams = {
  readonly hover: TerminalShellDropTarget | null;
};

type Session = SourceParams & {
  readonly head: PaneRect | null;
  readonly stop: () => void;
};

let session: Session | null = null;

let previewTimer: ReturnType<typeof setTimeout> | undefined;

const isOutside = ({ x, y, head }: TearParams): boolean =>
  head === null ||
  x < head.x - TEAR_DISTANCE_PX ||
  x > head.x + head.width + TEAR_DISTANCE_PX ||
  y < head.y - TEAR_DISTANCE_PX ||
  y > head.y + head.height + TEAR_DISTANCE_PX;

type PatchParams = {
  readonly view: Partial<TerminalShellDragView>;
};

type IdParams = {
  readonly id: TerminalTabId;
};

type StepParams = {
  readonly by: number;
};

type KeyParams = {
  readonly event: ReactKeyboardEvent<HTMLElement>;
};

const patch = ({ view }: PatchParams): void => {
  const before = terminalShellDragStore.get();
  if (before !== null) {
    terminalShellDragStore.set({ view: { ...before, ...view } });
  }
};

const hoverTo = ({ hover }: HoverParams): void => {
  const before = terminalShellDragStore.get();
  if (before === null || before.hover?.id === hover?.id) {
    return;
  }
  clearTimeout(previewTimer);
  patch({ view: { hover, isPreview: false } });
  if (hover !== null && hover.kind === 'edge') {
    previewTimer = setTimeout(
      () => {
        if (terminalShellDragStore.get()?.hover?.id === hover.id) {
          patch({ view: { isPreview: true } });
        }
      },
      before.isKeyboard ? 0 : PREVIEW_DELAY_MS,
    );
  }
};

const focusTab = ({ id }: IdParams): void => {
  requestAnimationFrame(() =>
    document.querySelector<HTMLElement>(`[data-terminal-tab="${id}"] [role="tab"]`)?.focus(),
  );
};

const endDrag = (): void => {
  clearTimeout(previewTimer);
  session?.stop();
  session = null;
  terminalShellDragStore.set({ view: null });
};

const cancel = (): void => {
  const view = terminalShellDragStore.get();
  if (view === null) {
    return;
  }
  endDrag();
  announce({ message: 'Move cancelled.' });
  if (view.isKeyboard) {
    focusTab({ id: view.tab.id });
  }
};

const dropShell = (): void => {
  const view = terminalShellDragStore.get();
  const source = session;
  if (view === null || source === null) {
    return;
  }
  if (view.hover === null) {
    cancel();
    return;
  }
  endDrag();
  const { hover } = view;
  void moveTerminalShell({
    tab: view.tab,
    from: view.panelKey,
    move:
      hover.kind === 'edge'
        ? { kind: 'split', side: hover.side }
        : { kind: 'join', panelKey: hover.panelKey, index: hover.index },
    known: source.known,
  }).then((isCommitted) => {
    if (isCommitted && view.isKeyboard) {
      focusTab({ id: view.tab.id });
    }
  });
};

const step = ({ by }: StepParams): void => {
  const view = terminalShellDragStore.get();
  if (view === null || view.targets.length === 0) {
    return;
  }
  const at = view.targets.findIndex((target) => target.id === view.hover?.id);
  const next = view.targets[(at + by + view.targets.length) % view.targets.length];
  if (next === undefined) {
    return;
  }
  hoverTo({ hover: next });
  announce({
    message: `${next.words}. ${view.targets.indexOf(next) + 1} of ${view.targets.length}.`,
  });
};

const key = ({ event }: KeyParams): boolean => {
  const view = terminalShellDragStore.get();
  if (view === null || !view.isKeyboard) {
    return false;
  }
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    event.stopPropagation();
    dropShell();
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

const begin = ({ tab, panelKey, known, x, y, isKeyboard }: BeginParams): void => {
  if (session !== null) {
    return;
  }
  const geometry = terminalShellGeometryOf();
  const targets = terminalShellTargetsOf({
    shellId: tab.id,
    ...geometry,
    landingOf: ({ from, side }) => terminalShellLandingOf({ from, side, known }),
  });
  const head = geometry.strips.find((strip) => strip.panelKey === panelKey)?.head ?? null;
  const listeners = new AbortController();
  const releaseEscape = registerEscapeLayer(() => cancel());
  window.addEventListener('blur', () => cancel(), { signal: listeners.signal });
  session = {
    tab,
    panelKey,
    known,
    head,
    stop: () => {
      listeners.abort();
      releaseEscape();
    },
  };
  terminalShellDragStore.set({
    view: {
      tab,
      panelKey,
      x,
      y,
      isTorn: isKeyboard,
      isKeyboard,
      isPreview: false,
      targets,
      panes: geometry.panes,
      hover: null,
    },
  });
  announce({
    message: isKeyboard
      ? `${tab.title} lifted. ${targets.length} places. Arrows to choose, Enter to drop, Escape to cancel.`
      : '',
  });
};

const move = ({ x, y }: MoveParams): void => {
  const view = terminalShellDragStore.get();
  if (view === null || session === null) {
    return;
  }
  const isTorn = view.isTorn || isOutside({ x, y, head: session.head });
  if (isTorn && !view.isTorn) {
    announce({ message: `${view.tab.title} torn off.` });
  }
  patch({ view: { x, y, isTorn } });
  hoverTo({ hover: terminalShellTargetAt({ targets: view.targets, x, y, isTorn }) });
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

const press = ({ event, tab, panelKey, known }: PressParams): void => {
  if (event.button !== 0 || session !== null) {
    return;
  }
  event.stopPropagation();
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
        begin({ tab, panelKey, known, ...start, isKeyboard: false });
      }
      move({ x: next.clientX, y: next.clientY });
    },
    { signal: listeners.signal },
  );
  const release = (): void => {
    listeners.abort();
    if (isActive) {
      suppressNextClick();
      dropShell();
    }
  };
  window.addEventListener('pointerup', release, { signal: listeners.signal });
  window.addEventListener('pointercancel', release, { signal: listeners.signal });
};

const lift = ({ tab, panelKey, known }: SourceParams): void => {
  begin({ tab, panelKey, known, x: 16, y: 60, isKeyboard: true });
};

export const terminalShellDrag = { press, lift, key };
