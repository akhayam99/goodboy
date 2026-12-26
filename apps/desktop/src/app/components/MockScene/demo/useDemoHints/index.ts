import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DemoChapter } from '../demoChapters';
import type { CoachMark } from '../DemoCoachMark';
import type { DemoHintReport, DemoRect } from '../director/demoProtocol';
import type { DemoHint } from '../hints/demoHintTypes';
import type { HintProgress } from '../hints/hintProgressTypes';
import { dwellOf } from '../hints/dwellOf';
import { RESULT_DWELL_MS } from '../hints/resultDwellMs';
import { stepsOf, type Steps } from '../hints/stepsOf';
import type { HintProgressControls } from '../useHintProgress';
import { useHintsEnabled } from '../useHintsEnabled';

type Params = {
  readonly chapter: DemoChapter;
  readonly progressControls: HintProgressControls;
};

export type HintTrack = {
  readonly chapterId: string;
  readonly settledIds: ReadonlyArray<string>;
  readonly isGuarding: boolean;
  readonly isFocusing: boolean;
};

export type HintReportParams = {
  readonly key: string;
  readonly report: DemoHintReport;
};

type AnchorState = {
  readonly chapterId: string;
  readonly hintId: string | null;
  readonly rect: DemoRect | null;
  readonly isOffscreen: boolean;
  readonly isClicked: boolean;
  readonly isPressed: boolean;
  readonly isRecovering: boolean;
};

type Hold = {
  readonly chapterId: string;
  readonly hintId: string;
  readonly phase: 'show' | 'wait';
};

export type OffscreenHint = {
  readonly hintId: string;
};

export type HintReveal = {
  readonly hintId: string;
  readonly count: number;
};

export type DemoHints = Steps & {
  readonly track: HintTrack | undefined;
  readonly coach: CoachMark | undefined;
  readonly offscreen: OffscreenHint | undefined;
  readonly progress: HintProgress;
  readonly held: DemoHint | undefined;
  readonly acting: DemoHint | undefined;
  readonly beatIndex: number;
  readonly nextBeatIndex: number | undefined;
  readonly reveal: HintReveal | undefined;
  readonly working: string | undefined;
  readonly isStuck: boolean;
  readonly isHidden: boolean;
  readonly isDismissed: boolean;
  readonly isRecovering: boolean;
  readonly onHintReport: (params: HintReportParams) => void;
  readonly hide: () => void;
  readonly dismiss: () => void;
  readonly show: () => void;
  readonly revealHint: () => void;
  readonly reset: () => void;
  readonly restart: () => void;
};

const HOLD_WAIT_MS = 20000;

export const useDemoHints = ({ chapter, progressControls }: Params): DemoHints => {
  const {
    progress,
    markTried,
    reset: resetProgress,
    settle: settleProgress,
    resetAll: resetAllProgress,
  } = progressControls;
  const { isEnabled, setEnabled } = useHintsEnabled();
  const [anchor, setAnchor] = useState<AnchorState | null>(null);
  const [reveal, setReveal] = useState<HintReveal | undefined>(undefined);
  const [hold, setHold] = useState<Hold | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);
  const [dismissedIds, setDismissedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [pulse, setPulse] = useState(0);
  const [workingIndex, setWorkingIndex] = useState<number | null>(null);
  const [stuckId, setStuckId] = useState<string | null>(null);
  const [hasPressed, setHasPressed] = useState(false);

  const { hints } = chapter;
  const steps = stepsOf({ chapter, progress });
  const { activeHint } = steps;
  const activeIdRef = useRef<string | undefined>(activeHint?.id);
  activeIdRef.current = activeHint?.id;
  const anchorIdRef = useRef<string | null>(null);
  const doneIdsRef = useRef(steps.doneIds);
  doneIdsRef.current = steps.doneIds;
  const pendingIdsRef = useRef(new Set<string>());

  const settledKey = [...steps.doneIds].sort().join(' ');

  useEffect(() => {
    pendingIdsRef.current.clear();
  }, [settledKey, chapter.id]);

  const shownChapterIdRef = useRef(chapter.id);
  useEffect(() => {
    const leftId = shownChapterIdRef.current;
    shownChapterIdRef.current = chapter.id;
    if (leftId !== chapter.id) {
      settleProgress({ chapterId: leftId });
    }
  }, [chapter.id, settleProgress]);

  const track = useMemo((): HintTrack | undefined => {
    if (hints.length === 0) {
      return undefined;
    }
    const ids = new Set(hints.map((hint) => hint.id));
    return {
      chapterId: chapter.id,
      settledIds: settledKey.length > 0 ? settledKey.split(' ').filter((id) => ids.has(id)) : [],
      isGuarding: isEnabled,
      isFocusing: hasPressed && isEnabled,
    };
  }, [hints, chapter.id, settledKey, isEnabled, hasPressed]);

  useEffect(() => {
    if (hold === null) {
      return;
    }
    const isShowing = hold.phase === 'show';
    const heldHint = hints.find((hint) => hint.id === hold.hintId);
    const timer = window.setTimeout(
      () => {
        const isNextShown =
          activeIdRef.current === undefined || anchorIdRef.current === activeIdRef.current;
        if (isShowing && !isNextShown) {
          setHold((previous) => (previous === hold ? { ...hold, phase: 'wait' } : previous));
          return;
        }
        setHold((previous) => (previous === hold ? null : previous));
      },
      isShowing
        ? heldHint === undefined
          ? RESULT_DWELL_MS
          : dwellOf({ hint: heldHint })
        : HOLD_WAIT_MS,
    );
    return () => window.clearTimeout(timer);
  }, [hold, hints]);

  const runningId = actingId !== null && actingId === activeHint?.id ? actingId : null;
  const limitMs = activeHint?.limitMs ?? 0;

  useEffect(() => {
    setStuckId(null);
    if (runningId === null) {
      return;
    }
    const timer = window.setTimeout(() => setStuckId(runningId), limitMs);
    return () => window.clearTimeout(timer);
  }, [runningId, limitMs]);

  const onHintReport = useCallback(
    ({ report }: HintReportParams) => {
      if (report.hintId !== null && !hints.some((hint) => hint.id === report.hintId)) {
        return;
      }
      if (report.type === 'blocked') {
        if (report.hintId !== activeIdRef.current) {
          return;
        }
        const blockedId = report.hintId;
        setDismissedIds((previous) => {
          if (!previous.has(blockedId)) {
            return previous;
          }
          return new Set([...previous].filter((id) => id !== blockedId));
        });
        setPulse((previous) => previous + 1);
        return;
      }
      if (report.type === 'tried') {
        const expected = hints.find(
          (hint) => !doneIdsRef.current.has(hint.id) && !pendingIdsRef.current.has(hint.id),
        );
        if (report.hintId !== expected?.id) {
          return;
        }
        pendingIdsRef.current.add(report.hintId);
        markTried({ chapterId: chapter.id, hintId: report.hintId });
        setHold({ chapterId: chapter.id, hintId: report.hintId, phase: 'show' });
        return;
      }
      anchorIdRef.current = report.hintId;
      setWorkingIndex(report.workingIndex ?? null);
      if (report.hintId !== null && report.hintId === activeIdRef.current) {
        setHold((previous) => (previous?.phase === 'wait' ? null : previous));
        if (report.isClicked === true) {
          setActingId(report.hintId);
          setHasPressed(true);
          setHold(null);
        }
      }
      setAnchor({
        chapterId: chapter.id,
        hintId: report.hintId,
        rect: report.rect,
        isOffscreen: report.isOffscreen,
        isClicked: report.isClicked === true,
        isPressed: report.isPressed === true,
        isRecovering: report.isRecovering === true,
      });
    },
    [hints, chapter.id, markTried],
  );

  const held =
    hold !== null && hold.chapterId === chapter.id
      ? hints.find((hint) => hint.id === hold.hintId)
      : undefined;
  const isFrameHeld = held !== undefined && hold?.phase === 'show';
  const frameHint = isFrameHeld ? held : (activeHint ?? hints.at(-1));
  const beatIndex = frameHint?.beat ?? 0;
  const frameHintIndex = hints.findIndex((hint) => hint.id === frameHint?.id);
  const nextBeatIndex = hints
    .slice(frameHintIndex + 1)
    .find((hint) => hint.beat !== beatIndex)?.beat;

  useEffect(() => {
    setAnchor(null);
  }, [beatIndex, chapter.id]);

  const acting = runningId === null ? undefined : activeHint;

  const current = anchor !== null && anchor.chapterId === chapter.id ? anchor : null;
  const isActive = current !== null && current.hintId === activeHint?.id;
  const isDismissed = activeHint !== undefined && dismissedIds.has(activeHint.id);
  const isOpen = activeHint !== undefined && isActive && isEnabled && !isDismissed && !isFrameHeld;
  const recovery = isActive && current.isRecovering ? activeHint?.recovery : undefined;

  const working =
    acting === undefined || workingIndex === null
      ? undefined
      : acting.working?.[workingIndex]?.text;

  const coach = useMemo((): CoachMark | undefined => {
    if (!isOpen || activeHint === undefined || current === null || current.rect === null) {
      return undefined;
    }
    if (current.isPressed) {
      return undefined;
    }
    return {
      hintId: activeHint.id,
      rect: current.rect,
      pulse,
    };
  }, [isOpen, activeHint, current, pulse]);

  const offscreen = useMemo((): OffscreenHint | undefined => {
    if (!isOpen || activeHint === undefined || current === null || !current.isOffscreen) {
      return undefined;
    }
    return { hintId: activeHint.id };
  }, [isOpen, activeHint, current]);

  const hide = useCallback(() => setEnabled({ isEnabled: false }), [setEnabled]);

  const dismiss = useCallback(() => {
    const id = activeIdRef.current;
    if (id === undefined) {
      return;
    }
    setDismissedIds((previous) => new Set([...previous, id]));
  }, []);

  const show = useCallback(() => {
    setDismissedIds(new Set());
    setEnabled({ isEnabled: true });
  }, [setEnabled]);

  const revealHint = useCallback(() => {
    if (activeHint === undefined) {
      return;
    }
    setReveal((previous) => ({ hintId: activeHint.id, count: (previous?.count ?? 0) + 1 }));
  }, [activeHint]);

  const reset = useCallback(() => {
    resetProgress({ chapterId: chapter.id });
    setAnchor(null);
    setHold(null);
    setActingId(null);
    setDismissedIds(new Set());
    setWorkingIndex(null);
  }, [resetProgress, chapter.id]);

  const restart = useCallback(() => {
    resetAllProgress();
    setAnchor(null);
    setHold(null);
    setActingId(null);
    setDismissedIds(new Set());
    setWorkingIndex(null);
  }, [resetAllProgress]);

  return {
    ...steps,
    progress,
    track,
    coach,
    offscreen,
    held,
    acting,
    beatIndex,
    nextBeatIndex,
    reveal,
    working,
    isStuck: runningId !== null && stuckId === runningId,
    isHidden: !isEnabled,
    isDismissed,
    isRecovering: recovery !== undefined,
    onHintReport,
    hide,
    dismiss,
    show,
    revealHint,
    reset,
    restart,
  };
};
