import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { appScrollTo } from '@goodboy/ui';
import type { AgentId } from '@goodboy/types';
import { ownSends } from '../../../../store/slices/agentQueue/ownSends';
import { anchorTopOf } from './anchorTopOf';
import { createSwapWatch, type SwapWatch } from './createSwapWatch';

const PIN_TOLERANCE_PX = 32;
const SETTLE_FRAMES = 30;
const STABLE_FRAMES = 3;
const OWN_SCROLL_TOLERANCE_PX = 2;
const ANSWER_TOP_GAP_PX = 56;
const ANCHOR_TOP_PX = 40;
export const TRANSCRIPT_FLOOR_PX = 60;
const ANSWER_SELECTOR = '[data-reveal-answer]';
const CONTENT_SELECTOR = '[data-scroll-content]';
const TURN_SELECTOR = '[data-turn]';
const CARD_SELECTOR = '[data-decision]';

const GESTURE_IDLE_MS = 160;
const JUMP_START_FRAMES = 12;
const CLAMP_DISTANCE_PX = 0.5;
const POINTER_END_EVENTS = ['pointerup', 'pointercancel'] as const;
const NON_SCROLL_TARGET_SELECTOR = 'button, a, input, textarea, select';

export const USER_SCROLL_EVENTS = ['wheel', 'touchmove', 'keydown'] as const;

type PointerDownParams = {
  readonly target: EventTarget | null;
};

type OverflowParams = {
  readonly keys: ReadonlyArray<string>;
};

type WritePinnedParams = {
  readonly isPinned: boolean;
};

type AskParams = {
  readonly isAskOpen: boolean;
};

type LaterAnchorParams = {
  readonly anchorKey: string;
  readonly seen: string | null;
  readonly openedAtMs: number;
};

const isLaterAnchor = ({ anchorKey, seen, openedAtMs }: LaterAnchorParams): boolean => {
  const sentAtMs = Date.parse(anchorKey);
  const floorMs = seen === null ? openedAtMs : Date.parse(seen);
  return Number.isFinite(sentAtMs) && Number.isFinite(floorMs) && sentAtMs > floorMs;
};

type Params = {
  readonly deps: ReadonlyArray<unknown>;
  readonly agentId: AgentId | null;
  readonly anchorKey?: string | null | undefined;
  readonly onRevealOverflow?: (params: OverflowParams) => void;
};

type AnswerTopParams = {
  readonly scroller: HTMLElement;
  readonly answer: HTMLElement;
};

const answerTopOf = ({ scroller, answer }: AnswerTopParams): number =>
  answer.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;

type TurnFitParams = {
  readonly scroller: HTMLElement;
  readonly turn: HTMLElement;
};

const turnTopOf = ({ scroller, turn }: TurnFitParams): number =>
  turn.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;

type SentTopParams = {
  readonly scroller: HTMLElement;
};

const sentTopOf = ({ scroller }: SentTopParams): number =>
  anchorTopOf({ scroller, minimumPx: ANCHOR_TOP_PX });

type SpacerParams = TurnFitParams & {
  readonly last: Element;
};

const spacerOf = ({ scroller, turn, last }: SpacerParams): number =>
  Math.max(
    0,
    scroller.clientHeight -
      sentTopOf({ scroller }) -
      (last.getBoundingClientRect().bottom - turn.getBoundingClientRect().top) -
      TRANSCRIPT_FLOOR_PX,
  );

type FrozenRoom = {
  readonly spacerPx: number;
  readonly cardPx: number;
};

const cardUnder = ({ scroller, turn }: TurnFitParams): HTMLElement | null => {
  const turnTop = turn.getBoundingClientRect().top;
  return (
    [...scroller.querySelectorAll<HTMLElement>(CARD_SELECTOR)].find(
      (each) => each.getBoundingClientRect().top >= turnTop,
    ) ?? null
  );
};

type CardParams = {
  readonly card: HTMLElement | null;
};

const cardHeightOf = ({ card }: CardParams): number => card?.getBoundingClientRect().height ?? 0;

type FrozenSpacerParams = TurnFitParams & {
  readonly frozen: FrozenRoom;
};

const frozenSpacerOf = ({ scroller, turn, frozen }: FrozenSpacerParams): number => {
  const card = cardUnder({ scroller, turn });
  const content = scroller.querySelector(CONTENT_SELECTOR);
  if (card === null || content === null) {
    return frozen.spacerPx;
  }
  const lostPx = Math.max(0, frozen.cardPx - cardHeightOf({ card }));
  return Math.min(frozen.spacerPx + lostPx, spacerOf({ scroller, turn: card, last: content }));
};

type ClampedTopParams = {
  readonly scroller: HTMLElement;
};

const clampedTopOf = ({ scroller }: ClampedTopParams): number =>
  Math.min(
    Math.max(0, scroller.scrollHeight - scroller.clientHeight),
    Math.max(0, scroller.scrollTop),
  );

type OverflowKeysParams = {
  readonly scroller: HTMLElement;
  readonly answers: ReadonlyArray<HTMLElement>;
};

const overflowKeysOf = ({ scroller, answers }: OverflowKeysParams): ReadonlyArray<string> => {
  const viewportBottom = scroller.getBoundingClientRect().bottom;
  return answers
    .filter((answer) => answer.getBoundingClientRect().bottom > viewportBottom)
    .map((answer) => answer.dataset['revealAnswer'] ?? '')
    .filter((key) => key !== '');
};

export const useScrollPin = ({ deps, agentId, anchorKey, onRevealOverflow }: Params) => {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const tailRef = useRef<HTMLDivElement>(null);
  const settleFrame = useRef<number | null>(null);
  const jumpFrame = useRef<number | null>(null);
  const [pinned, setPinned] = useState(true);
  const [isBehind, setIsBehind] = useState(false);
  const pinnedRef = useRef(true);
  const isBehindRef = useRef(false);
  const openedAtRef = useRef(Date.now());
  const isAnchoredRef = useRef(false);
  const isTurnAnchorRef = useRef(false);
  const isSpacerOnRef = useRef(false);
  const sentTurnRef = useRef<HTMLElement | null>(null);
  const spacerPxRef = useRef(0);
  const frozenSpacerRef = useRef<FrozenRoom | null>(null);
  const seenAnchorRef = useRef<string | null | undefined>(undefined);
  const isLockedRef = useRef(false);
  const ownTopRef = useRef<number | null>(null);
  const lastTopRef = useRef<number | null>(null);
  const lastHeightRef = useRef<number | null>(null);
  const isDraggingRef = useRef(false);
  const isPressedRef = useRef(false);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const observerRef = useRef<ResizeObserver | null>(null);
  const observedRef = useRef<Element | null>(null);
  const swapWatchRef = useRef<SwapWatch | null>(null);
  const overflowRef = useRef(onRevealOverflow);
  overflowRef.current = onRevealOverflow;

  const writePinned = useCallback(({ isPinned }: WritePinnedParams) => {
    if (pinnedRef.current === isPinned) {
      return;
    }
    pinnedRef.current = isPinned;
    setPinned(isPinned);
  }, []);

  const stopSettling = useCallback(() => {
    if (settleFrame.current !== null) {
      cancelAnimationFrame(settleFrame.current);
      settleFrame.current = null;
    }
  }, []);

  const stopJumpWatch = useCallback(() => {
    if (jumpFrame.current !== null) {
      cancelAnimationFrame(jumpFrame.current);
      jumpFrame.current = null;
    }
  }, []);

  const clearAnchor = useCallback(() => {
    isAnchoredRef.current = false;
    isTurnAnchorRef.current = false;
  }, []);

  const lastTurnOf = useCallback((): HTMLElement | null => {
    const turns = scrollerRef.current?.querySelectorAll<HTMLElement>(TURN_SELECTOR);
    if (turns === undefined) {
      return null;
    }
    return [...turns].reverse().find((turn) => getComputedStyle(turn).display !== 'none') ?? null;
  }, []);

  const sentTurnOf = useCallback((): HTMLElement | null => {
    const sent = sentTurnRef.current;
    return sent !== null && scrollerRef.current?.contains(sent) === true ? sent : lastTurnOf();
  }, [lastTurnOf]);

  const fitTail = useCallback(() => {
    const el = scrollerRef.current;
    const tail = tailRef.current;
    const turn = sentTurnOf();
    const lastTurn = lastTurnOf();
    const frozen = frozenSpacerRef.current;
    const measure = (): number => {
      if (el === null || turn === null || lastTurn === null || !isSpacerOnRef.current) {
        return 0;
      }
      return frozen === null
        ? spacerOf({ scroller: el, turn, last: lastTurn })
        : frozenSpacerOf({ scroller: el, turn, frozen });
    };
    const spacer = measure();
    spacerPxRef.current = spacer;
    if (tail !== null) {
      tail.style.height = `${TRANSCRIPT_FLOOR_PX + spacer}px`;
    }
  }, [lastTurnOf, sentTurnOf]);

  const measureBehind = useCallback(() => {
    const el = scrollerRef.current;
    if (el === null) {
      return;
    }
    const distance =
      el.scrollHeight - spacerPxRef.current - clampedTopOf({ scroller: el }) - el.clientHeight;
    const isNowBehind = distance >= PIN_TOLERANCE_PX;
    if (isBehindRef.current === isNowBehind) {
      return;
    }
    isBehindRef.current = isNowBehind;
    setIsBehind(isNowBehind);
  }, []);

  const applyFollow = useCallback(() => {
    const el = scrollerRef.current;
    if (!el || (!pinnedRef.current && !isAnchoredRef.current)) {
      return;
    }
    if (isDraggingRef.current || holdTimerRef.current !== null) {
      return;
    }
    lastTopRef.current = null;
    lastHeightRef.current = el.scrollHeight;
    const answers = [...el.querySelectorAll<HTMLElement>(ANSWER_SELECTOR)];
    const turn = isTurnAnchorRef.current ? sentTurnOf() : null;
    if (turn !== null) {
      const turnBottom = Math.max(0, el.scrollHeight - el.clientHeight);
      const turnTop = Math.max(0, turnTopOf({ scroller: el, turn }) - sentTopOf({ scroller: el }));
      appScrollTo({ viewport: el, top: Math.min(turnBottom, turnTop) });
      ownTopRef.current = el.scrollTop;
      const turnKeys = overflowKeysOf({ scroller: el, answers });
      if (turnKeys.length > 0) {
        overflowRef.current?.({ keys: turnKeys });
      }
      return;
    }
    const answer = answers[answers.length - 1];
    if (answer === undefined) {
      isLockedRef.current = false;
      if (isAnchoredRef.current) {
        clearAnchor();
        if (
          el.scrollHeight - clampedTopOf({ scroller: el }) - el.clientHeight <=
          CLAMP_DISTANCE_PX
        ) {
          writePinned({ isPinned: true });
        }
        return;
      }
      appScrollTo({ viewport: el, top: el.scrollHeight });
      ownTopRef.current = el.scrollTop;
      return;
    }
    if (isLockedRef.current) {
      appScrollTo({ viewport: el, top: el.scrollHeight });
      ownTopRef.current = el.scrollTop;
      return;
    }
    const bottom = Math.max(0, el.scrollHeight - el.clientHeight);
    const anchorTop = Math.max(0, answerTopOf({ scroller: el, answer }) - ANSWER_TOP_GAP_PX);
    isTurnAnchorRef.current = false;
    isAnchoredRef.current = anchorTop < bottom;
    appScrollTo({ viewport: el, top: Math.min(bottom, anchorTop) });
    ownTopRef.current = el.scrollTop;
    if (!isAnchoredRef.current) {
      return;
    }
    const keys = overflowKeysOf({ scroller: el, answers });
    if (keys.length > 0) {
      overflowRef.current?.({ keys });
    }
  }, [clearAnchor, sentTurnOf, writePinned]);

  useEffect(() => {
    writePinned({ isPinned: true });
    clearAnchor();
    isLockedRef.current = false;
    ownTopRef.current = null;
    isSpacerOnRef.current = false;
    frozenSpacerRef.current = null;
    sentTurnRef.current = null;
    seenAnchorRef.current = undefined;
    openedAtRef.current = Date.now();
    stopJumpWatch();
    fitTail();
  }, [agentId, writePinned, clearAnchor, fitTail, stopJumpWatch]);

  useEffect(() => {
    if (anchorKey === undefined) {
      return;
    }
    const seen = seenAnchorRef.current;
    if (seen === undefined) {
      seenAnchorRef.current = anchorKey;
      return;
    }
    if (
      anchorKey === null ||
      !isLaterAnchor({ anchorKey, seen, openedAtMs: openedAtRef.current })
    ) {
      return;
    }
    seenAnchorRef.current = anchorKey;
    if (agentId === null || !ownSends.claim({ agentId })) {
      measureBehind();
      return;
    }
    isSpacerOnRef.current = true;
    frozenSpacerRef.current = null;
    sentTurnRef.current = lastTurnOf();
    isTurnAnchorRef.current = true;
    isAnchoredRef.current = true;
    isLockedRef.current = false;
    writePinned({ isPinned: false });
    fitTail();
    applyFollow();
    measureBehind();
  }, [anchorKey, agentId, writePinned, lastTurnOf, fitTail, applyFollow, measureBehind]);

  const onContentResize = useCallback(() => {
    fitTail();
    applyFollow();
    measureBehind();
  }, [fitTail, applyFollow, measureBehind]);

  const observeContent = useCallback(() => {
    const el = scrollerRef.current;
    if (!(el instanceof HTMLElement) || typeof ResizeObserver === 'undefined') {
      return;
    }
    const content = el.querySelector(CONTENT_SELECTOR);
    if (content === null || content === observedRef.current) {
      return;
    }
    const observer = observerRef.current ?? new ResizeObserver(onContentResize);
    observer.disconnect();
    observer.observe(content);
    observer.observe(el);
    observerRef.current = observer;
    observedRef.current = content;
    swapWatchRef.current?.dispose();
    swapWatchRef.current = createSwapWatch({ content });
  }, [onContentResize]);

  useEffect(
    () => () => {
      observerRef.current?.disconnect();
      observerRef.current = null;
      swapWatchRef.current?.dispose();
      swapWatchRef.current = null;
      observedRef.current = null;
    },
    [],
  );

  useEffect(() => {
    observeContent();
    const el = scrollerRef.current;
    if (!el || !pinned) {
      return;
    }
    applyFollow();
    let last = el.scrollHeight;
    let frames = 0;
    let stable = 0;
    const tick = () => {
      const current = scrollerRef.current;
      if (!current) {
        settleFrame.current = null;
        return;
      }
      stable = current.scrollHeight === last ? stable + 1 : 0;
      last = current.scrollHeight;
      applyFollow();
      frames += 1;
      if (stable >= STABLE_FRAMES || frames >= SETTLE_FRAMES) {
        settleFrame.current = null;
        return;
      }
      settleFrame.current = requestAnimationFrame(tick);
    };
    stopSettling();
    settleFrame.current = requestAnimationFrame(tick);
    return stopSettling;
  }, [pinned, stopSettling, applyFollow, observeContent, ...deps]);

  const releaseGesture = useCallback(() => {
    if (holdTimerRef.current !== null) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    isDraggingRef.current = false;
    for (const name of POINTER_END_EVENTS) {
      window.removeEventListener(name, releaseGesture);
    }
    const el = scrollerRef.current;
    if (el === null) {
      return;
    }
    const lastTop = lastTopRef.current ?? ownTopRef.current;
    const lastHeight = lastHeightRef.current;
    const top = clampedTopOf({ scroller: el });
    const isClamp =
      lastHeight !== null &&
      el.scrollHeight < lastHeight &&
      el.scrollHeight - top - el.clientHeight <= CLAMP_DISTANCE_PX;
    lastTopRef.current = top;
    if (lastTop !== null && top < lastTop && !isClamp) {
      clearAnchor();
      writePinned({ isPinned: false });
      return;
    }
    applyFollow();
  }, [writePinned, applyFollow, clearAnchor]);

  const armHoldTimer = useCallback(() => {
    if (isDraggingRef.current) {
      return;
    }
    if (holdTimerRef.current !== null) {
      clearTimeout(holdTimerRef.current);
    }
    holdTimerRef.current = setTimeout(releaseGesture, GESTURE_IDLE_MS);
  }, [releaseGesture]);

  const onUserScroll = useCallback(() => {
    stopSettling();
    armHoldTimer();
  }, [stopSettling, armHoldTimer]);

  const releasePress = useCallback(() => {
    isPressedRef.current = false;
    for (const name of POINTER_END_EVENTS) {
      window.removeEventListener(name, releasePress);
    }
  }, []);

  const onPointerDown = useCallback(
    ({ target }: PointerDownParams) => {
      const el = scrollerRef.current;
      if (el === null || !(target instanceof Element)) {
        return;
      }
      if (target.closest(NON_SCROLL_TARGET_SELECTOR) !== null) {
        return;
      }
      isPressedRef.current = true;
      for (const name of POINTER_END_EVENTS) {
        window.addEventListener(name, releasePress);
      }
      const isScrollbar = target === el || !el.contains(target);
      if (!isScrollbar) {
        return;
      }
      stopSettling();
      if (holdTimerRef.current !== null) {
        clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
      isDraggingRef.current = true;
      for (const name of POINTER_END_EVENTS) {
        window.addEventListener(name, releaseGesture);
      }
    },
    [stopSettling, releaseGesture, releasePress],
  );

  const releaseFollow = useCallback(() => {
    const el = scrollerRef.current;
    const wasPinned = pinnedRef.current;
    const wasLocked = isLockedRef.current;
    const releasedTop = el === null ? null : clampedTopOf({ scroller: el });
    stopSettling();
    stopJumpWatch();
    clearAnchor();
    isLockedRef.current = false;
    lastTopRef.current = releasedTop;
    ownTopRef.current = null;
    writePinned({ isPinned: false });
    if (el === null || !wasPinned) {
      return;
    }
    let frames = 0;
    const tick = () => {
      jumpFrame.current = null;
      if (isAnchoredRef.current || clampedTopOf({ scroller: el }) !== releasedTop) {
        return;
      }
      frames += 1;
      if (frames < JUMP_START_FRAMES) {
        jumpFrame.current = requestAnimationFrame(tick);
        return;
      }
      isLockedRef.current = wasLocked;
      writePinned({ isPinned: true });
    };
    jumpFrame.current = requestAnimationFrame(tick);
  }, [stopSettling, stopJumpWatch, writePinned, clearAnchor]);

  const userInput = useMemo(
    () => ({ onInput: onUserScroll, onPointerDown, onRelease: releaseFollow }),
    [onUserScroll, onPointerDown, releaseFollow],
  );

  useEffect(
    () => () => {
      stopJumpWatch();
      if (holdTimerRef.current !== null) {
        clearTimeout(holdTimerRef.current);
      }
      for (const name of POINTER_END_EVENTS) {
        window.removeEventListener(name, releaseGesture);
        window.removeEventListener(name, releasePress);
      }
    },
    [releaseGesture, releasePress, stopJumpWatch],
  );

  const onScroll = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) {
      return;
    }
    const top = clampedTopOf({ scroller: el });
    const distance = el.scrollHeight - top - el.clientHeight;
    measureBehind();
    const lastTop = lastTopRef.current ?? ownTopRef.current;
    lastTopRef.current = top;
    const lastHeight = lastHeightRef.current;
    lastHeightRef.current = el.scrollHeight;
    const isUserInput = isDraggingRef.current || holdTimerRef.current !== null;
    if (holdTimerRef.current !== null) {
      armHoldTimer();
    }
    const isClamp =
      lastHeight !== null && el.scrollHeight < lastHeight && distance <= CLAMP_DISTANCE_PX;
    const isUserMove = isUserInput && !isClamp && lastTop !== null && top !== lastTop;
    if (isUserMove && isAnchoredRef.current) {
      clearAnchor();
      writePinned({ isPinned: distance < PIN_TOLERANCE_PX });
    }
    if (isClamp && !isUserInput && isAnchoredRef.current) {
      applyFollow();
      return;
    }
    const isUp = lastTop !== null && top < lastTop && !isClamp;
    if (isUserMove && isUp) {
      stopSettling();
      writePinned({ isPinned: false });
      return;
    }
    const isLayoutMove =
      isUp &&
      !isUserInput &&
      !isPressedRef.current &&
      ((lastHeight !== null && el.scrollHeight !== lastHeight) ||
        swapWatchRef.current?.hasSwapped() === true);
    if (isLayoutMove && (pinnedRef.current || isAnchoredRef.current)) {
      applyFollow();
      return;
    }
    const ownTop = ownTopRef.current;
    const isOwn = ownTop !== null && Math.abs(top - ownTop) <= OWN_SCROLL_TOLERANCE_PX;
    if (isOwn) {
      if (isAnchoredRef.current) {
        writePinned({ isPinned: false });
        return;
      }
      if (distance < PIN_TOLERANCE_PX) {
        writePinned({ isPinned: true });
      }
      return;
    }
    clearAnchor();
    const isDown = lastTop === null || top > lastTop || isClamp;
    if (distance < PIN_TOLERANCE_PX && (pinnedRef.current || isDown)) {
      isLockedRef.current = el.querySelector(ANSWER_SELECTOR) !== null;
      writePinned({ isPinned: true });
      return;
    }
    if (isUp && settleFrame.current === null) {
      writePinned({ isPinned: false });
    }
  }, [applyFollow, armHoldTimer, clearAnchor, measureBehind, stopSettling, writePinned]);

  const jumpToLatest = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) {
      return;
    }
    clearAnchor();
    isLockedRef.current = true;
    ownTopRef.current = null;
    lastTopRef.current = null;
    isSpacerOnRef.current = false;
    frozenSpacerRef.current = null;
    fitTail();
    appScrollTo({ viewport: el, top: el.scrollHeight, behavior: 'smooth' });
  }, [clearAnchor, fitTail]);

  const holdForAsk = useCallback(
    ({ isAskOpen }: AskParams) => {
      frozenSpacerRef.current = null;
      fitTail();
      const isAtEnd = pinnedRef.current || isTurnAnchorRef.current;
      if (!isAskOpen || !isAtEnd || spacerPxRef.current === 0) {
        return;
      }
      const el = scrollerRef.current;
      const turn = sentTurnOf();
      const card = el === null || turn === null ? null : cardUnder({ scroller: el, turn });
      frozenSpacerRef.current = {
        spacerPx: spacerPxRef.current,
        cardPx: cardHeightOf({ card }),
      };
      isLockedRef.current = true;
      clearAnchor();
      writePinned({ isPinned: true });
      applyFollow();
    },
    [applyFollow, clearAnchor, fitTail, sentTurnOf, writePinned],
  );

  const isHolding = useCallback(() => pinnedRef.current || isAnchoredRef.current, []);

  return {
    scrollerRef,
    tailRef,
    pinned,
    isBehind,
    onScroll,
    onUserScroll,
    onPointerDown,
    userInput,
    jumpToLatest,
    isHolding,
    holdForAsk,
  };
};
