import type { AppStore } from '../../../../../store/store';
import type { DemoHint, HintProbe } from '../hints/demoHintTypes';
import { dwellOf } from '../hints/dwellOf';
import { DEMO_PROTOCOL, type DemoHintReport, type DemoRect } from './demoProtocol';
import type { DirectorStore } from './directorTypes';
import { createResultTracker } from './createResultTracker';

type ReportParams = {
  readonly report: DemoHintReport;
};

type TrackParams = {
  readonly chapterId: string;
};

type Params = {
  readonly store: DirectorStore;
  readonly view: Window;
  readonly generation: () => number;
  readonly hintsOf: (params: TrackParams) => ReadonlyArray<DemoHint>;
  readonly onReport: (params: ReportParams) => void;
};

type RevealParams = {
  readonly hintId: string;
};

type SetTrackParams = {
  readonly chapterId: string;
  readonly settledIds: ReadonlyArray<string>;
  readonly isGuarding?: boolean;
  readonly isFocusing?: boolean;
};

export type HintEngine = {
  readonly setTrack: (params: SetTrackParams) => void;
  readonly reveal: (params: RevealParams) => void;
  readonly reset: () => void;
  readonly dispose: () => void;
};

type ProbeParams = {
  readonly hint: DemoHint;
  readonly state: AppStore;
};

type AnchorParams = {
  readonly hint: DemoHint;
  readonly probe: HintProbe;
};

type SelectorParams = {
  readonly anchor: DemoHint['anchor'];
  readonly probe: HintProbe;
};

type Anchor = {
  readonly element: Element | null;
  readonly isRecovering: boolean;
};

type DwellParams = {
  readonly hint: DemoHint;
};

type StateParams = {
  readonly state: AppStore;
};

type FocusParams = {
  readonly hintId: string;
  readonly element: Element;
};

type ElementParams = {
  readonly element: Element | null;
  readonly isRecovering: boolean;
};

const CUT_TOLERANCE = 2;
const HOVER_GRACE_MS = 600;
const MAX_DWELL_MS = 8000;
const DWELL_SLACK_MS = 30;
const POLL_MS = 250;
const STABLE_FRAMES = 2;
const ARRIVAL_CAP_MS = 1200;

const WATCHED_EVENTS = ['resize', 'scroll', 'transitionend', 'animationend'] as const;

type GuardParams = {
  readonly event: MouseEvent | KeyboardEvent;
};

type FieldParams = {
  readonly element: Element;
};

type ControlParams = {
  readonly target: Node;
};

const TEXT_FIELD = 'textarea, input, [contenteditable="true"], [role="textbox"]';
const CONTROL = `${TEXT_FIELD}, button, a[href], summary, [role="button"], [role="tab"], [role="menuitem"]`;

const isTextField = ({ element }: FieldParams): boolean => element.matches(TEXT_FIELD);

const isOnControl = ({ target }: ControlParams): boolean =>
  target instanceof Element && target.closest(CONTROL) !== null;

const isEnterElsewhere = ({ event }: GuardParams): boolean =>
  event instanceof KeyboardEvent &&
  event.key === 'Enter' &&
  event.target instanceof Node &&
  !isOnControl({ target: event.target });

const isTyping = ({ event }: GuardParams): boolean =>
  event instanceof KeyboardEvent &&
  event.target instanceof Element &&
  isTextField({ element: event.target }) &&
  !event.metaKey &&
  !event.ctrlKey &&
  (event.key.length === 1 || event.key === 'Backspace' || event.key === 'Delete');

type MovingParams = {
  readonly root: Document;
  readonly element: Element;
};

const chainOf = ({ element }: FieldParams): ReadonlySet<unknown> => {
  const chain = new Set<unknown>();
  for (let node: Element | null = element; node !== null; node = node.parentElement) {
    chain.add(node);
  }
  return chain;
};

const isMoving = ({ root, element }: MovingParams): boolean => {
  if (!('getAnimations' in root)) {
    return false;
  }
  const chain = chainOf({ element });
  return root.getAnimations().some((animation) => {
    const { effect } = animation;
    if (effect === null || animation.playState !== 'running') {
      return false;
    }
    if (effect.getTiming().iterations === Infinity) {
      return false;
    }
    return 'target' in effect && chain.has(effect.target);
  });
};

type Placement = {
  readonly element: Element | null;
  readonly rect: DemoRect | null;
  readonly isOffscreen: boolean;
  readonly isCut: boolean;
  readonly isRecovering: boolean;
};

type Current = {
  readonly hint: DemoHint;
  readonly placement: Placement;
};

const MISSING: Placement = {
  element: null,
  rect: null,
  isOffscreen: false,
  isCut: false,
  isRecovering: false,
};

type Box = {
  readonly top: number;
  readonly left: number;
  readonly bottom: number;
  readonly right: number;
};

type BoxParams = {
  readonly box: Box;
};

const rectOfBox = ({ box }: BoxParams): DemoRect | null => {
  const width = box.right - box.left;
  const height = box.bottom - box.top;
  if (width <= 0 || height <= 0) {
    return null;
  }
  return {
    x: Math.round(box.left),
    y: Math.round(box.top),
    width: Math.round(width),
    height: Math.round(height),
  };
};

type ClipParams = {
  readonly element: Element;
  readonly view: Window;
};

const isClipping = ({ element, view }: ClipParams): boolean => {
  const style = view.getComputedStyle(element);
  return style.overflowX !== 'visible' || style.overflowY !== 'visible';
};

const visibleBoxOf = ({ element, view }: ClipParams): Box => {
  let box: Box = { top: 0, left: 0, bottom: view.innerHeight, right: view.innerWidth };
  for (let parent = element.parentElement; parent !== null; parent = parent.parentElement) {
    if (!isClipping({ element: parent, view })) {
      continue;
    }
    const clip = parent.getBoundingClientRect();
    box = {
      top: Math.max(box.top, clip.top),
      left: Math.max(box.left, clip.left),
      bottom: Math.min(box.bottom, clip.bottom),
      right: Math.min(box.right, clip.right),
    };
  }
  return box;
};

export const createHintEngine = ({
  store,
  view,
  generation,
  hintsOf,
  onReport,
}: Params): HintEngine => {
  const root = view.document;
  let trackedId: string | null = null;
  let hints: ReadonlyArray<DemoHint> = [];
  let settled: ReadonlySet<string> = new Set();
  const done = new Set<string>();
  const armed = new Set<string>();
  const clicked = new Set<string>();
  const clickedElements = new Map<string, Element>();
  const spent = new Set<string>();
  const chained = new Set<string>();
  let chainTimer: number | null = null;
  let settling: ReadonlyArray<DemoHint> = [];
  const scrolled = new Set<string>();
  const baselines = new Map<string, AppStore>();
  let lastSignature = '';
  let shownId: string | null = null;
  let isShownPlaced = false;
  let isShownRecovering = false;
  let candidate = '';
  let stableFrames = 0;
  let arrivingId: string | null = null;
  let arrivingSince = 0;
  let pending: number | null = null;
  let isDisposed = false;
  let isGuarding = false;
  let isFocusing = false;
  let hasActedSinceShown = false;
  let dwellUntil = 0;
  let dwellStart = 0;
  let dwellTimer: number | null = null;
  let pollTimer: number | null = null;
  const results = createResultTracker({ view, onChange: () => schedule() });

  const envelope = () => ({
    channel: DEMO_PROTOCOL.channel,
    version: DEMO_PROTOCOL.version,
    generation: generation(),
  });

  const probeOf = ({ hint, state }: ProbeParams): HintProbe => ({
    state,
    start: baselines.get(hint.id) ?? state,
    root,
    isAnchorClicked: clicked.has(hint.id),
  });

  const elementOf = ({ anchor, probe }: SelectorParams): Element | null => {
    const selector = typeof anchor === 'string' ? anchor : anchor(probe);
    if (selector === null) {
      return null;
    }
    return root.querySelector(selector);
  };

  const ownAnchorOf = ({ hint, probe }: AnchorParams): Element | null =>
    elementOf({ anchor: hint.anchor, probe });

  const anchorOf = ({ hint, probe }: AnchorParams): Anchor => {
    const own = ownAnchorOf({ hint, probe });
    if (own !== null || hint.recoveryAnchor === undefined) {
      return { element: own, isRecovering: false };
    }
    const back = elementOf({ anchor: hint.recoveryAnchor, probe });
    return { element: back, isRecovering: back !== null };
  };

  const placementOf = ({ element, isRecovering }: ElementParams): Placement => {
    if (element === null) {
      return MISSING;
    }
    const box = element.getBoundingClientRect();
    if (box.width <= 0 && box.height <= 0) {
      return MISSING;
    }
    const visible = visibleBoxOf({ element, view });
    const centerX = box.left + box.width / 2;
    const centerY = box.top + box.height / 2;
    const isShown =
      centerX >= visible.left &&
      centerX <= visible.right &&
      centerY >= visible.top &&
      centerY <= visible.bottom;
    if (!isShown) {
      return { element, rect: null, isOffscreen: true, isCut: false, isRecovering };
    }
    const isCut =
      box.top < visible.top - CUT_TOLERANCE ||
      box.bottom > visible.bottom + CUT_TOLERANCE ||
      box.left < visible.left - CUT_TOLERANCE ||
      box.right > visible.right + CUT_TOLERANCE;
    return {
      element,
      rect: rectOfBox({ box }),
      isOffscreen: false,
      isCut,
      isRecovering,
    };
  };

  const activeOf = (): DemoHint | undefined =>
    hints.find((hint) => !done.has(hint.id) && !settled.has(hint.id));

  const placeHint = ({ hint, state }: ProbeParams): Placement => {
    const probe = probeOf({ hint, state });
    const { element: anchor, isRecovering } = anchorOf({ hint, probe });
    const place = (): Placement =>
      placementOf({
        element: anchor,
        isRecovering,
      });
    const placement = place();
    const isScrollNeeded = placement.isOffscreen || placement.isCut;
    if (anchor === null || !isScrollNeeded || scrolled.has(hint.id) || results.isOpen()) {
      return placement;
    }
    scrolled.add(hint.id);
    anchor.scrollIntoView({ block: 'center', inline: 'nearest' });
    return place();
  };

  const currentOf = ({ state }: StateParams): Current | undefined => {
    const hint = activeOf();
    if (hint === undefined || !hint.revealWhen(probeOf({ hint, state }))) {
      return undefined;
    }
    const placement = placeHint({ hint, state });
    if (placement.rect !== null || placement.isOffscreen) {
      return { hint, placement };
    }
    return undefined;
  };

  const workingIndexOf = ({ hint, state }: ProbeParams): number | null => {
    if (!clicked.has(hint.id)) {
      return null;
    }
    const probe = probeOf({ hint, state });
    const held = (hint.working ?? []).flatMap((line, index) => (line.when(probe) ? [index] : []));
    return held.at(-1) ?? null;
  };

  const focusControl = ({ hintId, element }: FocusParams): void => {
    if (!isFocusing || hasActedSinceShown || clicked.has(hintId)) {
      return;
    }
    const control = element.matches(CONTROL) ? element : element.querySelector(CONTROL);
    if (!(control instanceof HTMLElement)) {
      return;
    }
    if (root.activeElement !== control) {
      control.focus({ preventScroll: true });
    }
  };

  const startDwell = ({ hint }: DwellParams): void => {
    dwellStart = Date.now();
    dwellUntil = dwellStart + dwellOf({ hint });
  };

  const isDwelling = (): boolean => {
    if (dwellUntil === 0) {
      return false;
    }
    const now = Date.now();
    if (results.isHovered() && now < dwellStart + MAX_DWELL_MS) {
      dwellUntil = Math.max(dwellUntil, now + HOVER_GRACE_MS);
    }
    if (now >= dwellUntil) {
      dwellUntil = 0;
      return false;
    }
    if (dwellTimer !== null) {
      view.clearTimeout(dwellTimer);
    }
    dwellTimer = view.setTimeout(schedule, dwellUntil - now + DWELL_SLACK_MS);
    return true;
  };

  const evaluate = (): void => {
    pending = null;
    if (isDisposed) {
      return;
    }
    if (hints.length === 0) {
      return;
    }
    const state = store.getState();
    for (let hint = activeOf(); hint !== undefined; hint = activeOf()) {
      const probe = probeOf({ hint, state });
      if (!armed.has(hint.id) && hint.revealWhen(probe)) {
        armed.add(hint.id);
        baselines.set(hint.id, state);
      }
      if (!armed.has(hint.id) || !hint.doneWhen(probe)) {
        break;
      }
      done.add(hint.id);
      startDwell({ hint });
      settling = [...settling, hint];
      onReport({ report: { ...envelope(), type: 'tried', hintId: hint.id } });
    }
    if (!isDwelling()) {
      for (const hint of settling) {
        hint.settle?.({ root });
      }
      settling = [];
    }
    const current = currentOf({ state });
    const rect = current?.placement.rect ?? null;
    const isOffscreen = current?.placement.isOffscreen ?? false;
    const isRecovering = current?.placement.isRecovering ?? false;
    const hintId = current?.hint.id ?? null;
    const element = current?.placement.element ?? null;
    for (const [pressedId, pressed] of clickedElements) {
      if (pressed === element) {
        continue;
      }
      clickedElements.delete(pressedId);
      if (!pressed.isConnected) {
        spent.add(pressedId);
      }
    }
    if (hintId !== null && isRecovering) {
      spent.delete(hintId);
    }
    const isClicked = hintId !== null && clicked.has(hintId);
    const chain = current?.hint.chain;
    const isChaining =
      hintId !== null &&
      chain !== undefined &&
      isClicked &&
      !chained.has(hintId) &&
      root.querySelector(chain.selector) !== null;
    if (isChaining && chainTimer === null) {
      chainTimer = view.setTimeout(() => {
        chainTimer = null;
        const target = root.querySelector(chain.selector);
        const isReady =
          target instanceof HTMLElement && target.getAttribute('aria-disabled') !== 'true';
        if (isReady && !(target instanceof HTMLButtonElement && target.disabled)) {
          chained.add(hintId);
          target.click();
        }
        schedule();
      }, chain.delayMs);
    }
    const isPressed =
      hintId !== null &&
      (spent.has(hintId) || (element !== null && clickedElements.get(hintId) === element));
    if (rect === null) {
      candidate = '';
      stableFrames = 0;
      arrivingId = null;
    }
    const active = activeOf();
    const workingIndex = active === undefined ? null : workingIndexOf({ hint: active, state });
    const signature = JSON.stringify({
      hintId,
      rect,
      isOffscreen,
      isClicked,
      isPressed,
      isRecovering,
      workingIndex,
    });
    if (signature === lastSignature) {
      if (hintId !== null && element !== null && rect !== null && !isRecovering) {
        focusControl({ hintId, element });
      }
      return;
    }
    const isArriving =
      hintId !== null &&
      rect !== null &&
      (shownId !== hintId || !isShownPlaced || isShownRecovering !== isRecovering);
    if (isArriving) {
      const key = JSON.stringify({ hintId, rect });
      const now = Date.now();
      if (arrivingId !== hintId) {
        arrivingId = hintId;
        arrivingSince = now;
      }
      stableFrames = key === candidate ? stableFrames + 1 : 1;
      candidate = key;
      const isSettling =
        stableFrames < STABLE_FRAMES || (element !== null && isMoving({ root, element }));
      if (isSettling && now - arrivingSince < ARRIVAL_CAP_MS) {
        schedule();
        return;
      }
    }
    candidate = '';
    stableFrames = 0;
    arrivingId = null;
    if (shownId !== hintId) {
      hasActedSinceShown = false;
    }
    shownId = hintId;
    isShownPlaced = rect !== null;
    isShownRecovering = isRecovering;
    lastSignature = signature;
    onReport({
      report: {
        ...envelope(),
        type: 'anchor',
        hintId,
        rect,
        isOffscreen,
        isClicked,
        isPressed,
        isRecovering,
        workingIndex,
      },
    });
    schedule();
  };

  const schedule = (): void => {
    if (pending !== null || isDisposed) {
      return;
    }
    pending = view.requestAnimationFrame(evaluate);
  };

  const flush = (): void => {
    if (pending !== null) {
      view.cancelAnimationFrame(pending);
    }
    evaluate();
  };

  const poll = (): void => {
    if (isDisposed) {
      return;
    }
    flush();
    pollTimer = view.setTimeout(poll, POLL_MS);
  };

  const guard = ({ event }: GuardParams): void => {
    if (!isGuarding || !event.isTrusted || !(event.target instanceof Node)) {
      return;
    }
    const active = activeOf();
    if (active === undefined) {
      return;
    }
    const state = store.getState();
    const { element: own } = anchorOf({ hint: active, probe: probeOf({ hint: active, state }) });
    if (own?.contains(event.target) === true) {
      return;
    }
    const { target } = event;
    if (isEnterElsewhere({ event }) && active.isEnterPress === true && own !== null) {
      clicked.add(active.id);
      clickedElements.set(active.id, own);
      schedule();
      return;
    }
    if (
      isTyping({ event }) &&
      target instanceof Element &&
      active.isBlocked?.({ target }) === true
    ) {
      event.preventDefault();
      event.stopImmediatePropagation();
      onReport({ report: { ...envelope(), type: 'blocked', hintId: active.id } });
      return;
    }
    const isActivation =
      event.type === 'click' ||
      (event instanceof KeyboardEvent && (event.key === 'Enter' || event.key === ' '));
    if (!isActivation) {
      return;
    }
    if (target instanceof Element && active.isBlocked?.({ target }) === true) {
      event.preventDefault();
      event.stopImmediatePropagation();
      onReport({ report: { ...envelope(), type: 'blocked', hintId: active.id } });
      return;
    }
    const skipping = hints
      .slice(hints.indexOf(active) + 1)
      .map((hint) => ownAnchorOf({ hint, probe: probeOf({ hint, state }) }))
      .filter((anchor) => anchor !== null && !isTextField({ element: anchor }));
    const isOnSkipping = skipping.some((anchor) => anchor?.contains(target) === true);
    const isEnterAnywhere =
      event instanceof KeyboardEvent &&
      event.key === 'Enter' &&
      skipping.length > 0 &&
      !isOnControl({ target });
    if (!isOnSkipping && !isEnterAnywhere) {
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    onReport({ report: { ...envelope(), type: 'blocked', hintId: active.id } });
  };

  const clickListener = new AbortController();

  for (const type of ['click', 'keydown'] as const) {
    view.addEventListener(type, (event) => guard({ event }), {
      capture: true,
      signal: clickListener.signal,
    });
  }

  for (const type of ['pointerdown', 'keydown'] as const) {
    view.addEventListener(
      type,
      (event) => {
        hasActedSinceShown = hasActedSinceShown || event.isTrusted;
      },
      { capture: true, signal: clickListener.signal },
    );
  }

  const unsubscribe = store.subscribe(schedule);
  const mutations = new MutationObserver(schedule);
  mutations.observe(root.documentElement, { subtree: true, childList: true, attributes: true });
  for (const type of WATCHED_EVENTS) {
    view.addEventListener(type, schedule, { capture: true, passive: true });
  }
  view.addEventListener(
    'click',
    (event) => {
      if (!event.isTrusted || !(event.target instanceof Node)) {
        return;
      }
      const hint = activeOf();
      const { element: anchor, isRecovering } =
        hint === undefined
          ? { element: null, isRecovering: false }
          : anchorOf({ hint, probe: probeOf({ hint, state: store.getState() }) });
      if (hint === undefined || anchor === null || isRecovering || !anchor.contains(event.target)) {
        schedule();
        return;
      }
      if (hint.press !== undefined && !anchor.matches(hint.press)) {
        schedule();
        return;
      }
      clicked.add(hint.id);
      clickedElements.set(hint.id, anchor);
      flush();
    },
    { capture: true, signal: clickListener.signal },
  );

  return {
    setTrack: ({
      chapterId: track,
      settledIds,
      isGuarding: isGuardOn = false,
      isFocusing: isFocusOn = false,
    }) => {
      if (trackedId !== track) {
        scrolled.clear();
      }
      trackedId = track;
      isGuarding = isGuardOn;
      isFocusing = isFocusOn;
      hints = hintsOf({ chapterId: track });
      settled = new Set(settledIds);
      lastSignature = '';
      schedule();
      if (pollTimer === null) {
        pollTimer = view.setTimeout(poll, POLL_MS);
      }
    },
    reveal: ({ hintId }) => {
      const hint = hints.find((entry) => entry.id === hintId);
      if (hint === undefined) {
        return;
      }
      const { element: anchor } = anchorOf({
        hint,
        probe: probeOf({ hint, state: store.getState() }),
      });
      anchor?.scrollIntoView({ block: 'center', inline: 'nearest' });
      schedule();
    },
    reset: () => {
      done.clear();
      armed.clear();
      clicked.clear();
      clickedElements.clear();
      spent.clear();
      chained.clear();
      hasActedSinceShown = false;
      if (chainTimer !== null) {
        view.clearTimeout(chainTimer);
        chainTimer = null;
      }
      settling = [];
      scrolled.clear();
      baselines.clear();
      lastSignature = '';
      shownId = null;
      isShownPlaced = false;
      isShownRecovering = false;
      candidate = '';
      stableFrames = 0;
      arrivingId = null;
      dwellUntil = 0;
      results.reset();
      schedule();
    },
    dispose: () => {
      isDisposed = true;
      if (pending !== null) {
        view.cancelAnimationFrame(pending);
      }
      if (dwellTimer !== null) {
        view.clearTimeout(dwellTimer);
      }
      if (pollTimer !== null) {
        view.clearTimeout(pollTimer);
      }
      if (chainTimer !== null) {
        view.clearTimeout(chainTimer);
      }
      results.dispose();
      unsubscribe();
      mutations.disconnect();
      for (const type of WATCHED_EVENTS) {
        view.removeEventListener(type, schedule, { capture: true });
      }
      clickListener.abort();
    },
  };
};
