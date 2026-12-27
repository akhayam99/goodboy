import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { FindBar, appScrollIntoView } from '@goodboy/ui';
import { findSources } from '../../../shared/lib/findSources';
import { useAppStore } from '../../../store';
import { releaseFollowAt } from '../../chat/releaseFollowAt';
import { findSummaryOf } from '../../../shared/utils/findSummaryOf';
import type { ViewFind } from '../../../store/slices/search-index/state';
import { captureLocation } from '../../../store/slices/navigation/captureLocation';
import { locationKey } from '../../../store/slices/navigation/locationKey';
import { collectMatches, type FindMatch, type FindMatches } from './collectMatches';
import { pickTargetIndex } from './pickTargetIndex';
import { clearFindHighlights, paintFindHighlights } from './findHighlights';

const POLL_MS = 150;
const SETTLE_MS = 3_000;
const REFRESH_MS = 120;
const READING_SUMMARY = 'Reading files';

type Resolved = FindMatches & {
  readonly base: number;
};

type SameParams = {
  readonly left: FindMatch;
  readonly right: FindMatch;
};

const isSameMatch = ({ left, right }: SameParams): boolean => {
  if (left.line !== null || right.line !== null) {
    return left.line?.id === right.line?.id && left.start === right.start;
  }
  return left.range?.startContainer === right.range?.startContainer && left.start === right.start;
};

const rangesOf = ({ matches }: Pick<FindMatches, 'matches'>): ReadonlyArray<Range> =>
  matches.flatMap(({ range }) => (range === null ? [] : [range]));

type TargetParams = {
  readonly matches: ReadonlyArray<FindMatch>;
  readonly target: string | null;
};

const targetIndexOf = ({ matches, target }: TargetParams): number => {
  const ranges = rangesOf({ matches });
  const picked = ranges[pickTargetIndex({ ranges, target })];
  return Math.max(
    0,
    matches.findIndex(({ range }) => range !== null && range === picked),
  );
};

const reducedMotion = (): boolean =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

type RangeParams = {
  readonly range: Range;
};

const revealRange = ({ range }: RangeParams): void => {
  const element = range.startContainer.parentElement;
  releaseFollowAt({ element });
  appScrollIntoView({
    element,
    block: 'center',
    behavior: reducedMotion() ? 'auto' : 'smooth',
  });
};

type WrapParams = {
  readonly index: number;
  readonly total: number;
};

const wrap = ({ index, total }: WrapParams): number => ((index % total) + total) % total;

const livePlaceKey = (): string => locationKey(captureLocation({ state: useAppStore.getState() }));

type Props = {
  readonly viewFind: ViewFind;
};

export const FindSession = ({ viewFind }: Props) => {
  const stepViewFind = useAppStore((state) => state.stepViewFind);
  const stopViewFind = useAppStore((state) => state.stopViewFind);
  const typeViewFind = useAppStore((state) => state.typeViewFind);
  const placeKey = useAppStore((state) => locationKey(captureLocation({ state })));
  const listenToSources = useCallback(
    (listener: () => void) => findSources.listen({ listener }),
    [],
  );
  const source = useSyncExternalStore(listenToSources, findSources.current);
  const [resolved, setResolved] = useState<Resolved | null>(null);
  const anchorKey = useRef<string | null>(null);
  const { query, target, scope, startedAt, steps, isTyped, focusSteps } = viewFind;
  const askKey = `${startedAt}\n${isTyped}\n${scope}\n${query}`;
  const resolvedAsk = useRef<string | null>(null);
  const shownRef = useRef<FindMatch | null>(null);
  const stepsRef = useRef(steps);
  stepsRef.current = steps;

  const refresh = useCallback(() => {
    const found = collectMatches({ query, scope, source });
    const shown = shownRef.current;
    const index =
      shown === null
        ? -1
        : found.matches.findIndex((match) => isSameMatch({ left: match, right: shown }));
    setResolved((previous) => ({
      ...found,
      base: index < 0 ? (previous?.base ?? 0) : index - stepsRef.current,
    }));
  }, [query, scope, source]);

  useEffect(() => {
    if (resolvedAsk.current === askKey) {
      refresh();
      return;
    }
    let isCancelled = false;
    let lastCount = -1;
    const tick = (): void => {
      if (isCancelled) {
        return;
      }
      const found = collectMatches({ query, scope, source });
      const count = found.matches.length;
      const isSettled = isTyped || (count > 0 && count === lastCount);
      const isLate = Date.now() - startedAt > SETTLE_MS;
      lastCount = count;
      if (!isSettled && !isLate) {
        window.setTimeout(tick, POLL_MS);
        return;
      }
      anchorKey.current = livePlaceKey();
      resolvedAsk.current = askKey;
      shownRef.current = null;
      setResolved({
        ...found,
        base: isTyped ? 0 : targetIndexOf({ matches: found.matches, target }),
      });
    };
    tick();
    return () => {
      isCancelled = true;
    };
  }, [askKey, isTyped, query, refresh, scope, source, startedAt, target]);

  useEffect(() => clearFindHighlights, [askKey]);

  useEffect(() => {
    const root = source?.root() ?? null;
    if (root === null) {
      return;
    }
    let timer: number | null = null;
    const observer = new MutationObserver(() => {
      timer ??= window.setTimeout(() => {
        timer = null;
        refresh();
      }, REFRESH_MS);
    });
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
      if (timer !== null) {
        window.clearTimeout(timer);
      }
    };
  }, [refresh, source]);

  useEffect(() => {
    if (anchorKey.current !== null && anchorKey.current !== placeKey) {
      stopViewFind();
    }
  }, [placeKey, stopViewFind]);

  const total = resolved?.matches.length ?? 0;
  const current = total === 0 ? -1 : wrap({ index: (resolved?.base ?? 0) + steps, total });

  useEffect(() => {
    const match = current < 0 ? undefined : resolved?.matches[current];
    if (resolved === null || match === undefined) {
      clearFindHighlights();
      return;
    }
    const before = shownRef.current;
    const isShownAlready =
      before !== null &&
      isSameMatch({ left: before, right: match }) &&
      (before.range !== null || match.range === null);
    shownRef.current = match;
    paintFindHighlights({ ranges: rangesOf(resolved), current: match.range });
    if (isShownAlready) {
      return;
    }
    if (match.range !== null) {
      revealRange({ range: match.range });
      return;
    }
    if (match.line !== null) {
      source?.reveal({ line: match.line });
    }
  }, [resolved, current, source]);

  const isIdle = resolved === null || query.trim() === '';
  const counted = findSummaryOf({ count: total, index: current });
  const summary = {
    reading: READING_SUMMARY,
    partial: `${counted}, not all files read`,
    read: counted,
  }[resolved?.read ?? 'read'];

  return (
    <FindBar
      label="Find in view"
      placeholder="Find in this page"
      value={query}
      summary={isIdle ? '' : summary}
      isSummaryMuted={total === 0}
      canStep={total > 1}
      placement="window"
      focusStep={focusSteps > 0 ? focusSteps : null}
      onChange={({ value }) => typeViewFind({ query: value })}
      onStep={({ isBackwards }) => stepViewFind({ delta: isBackwards ? -1 : 1 })}
      onClose={stopViewFind}
    />
  );
};
