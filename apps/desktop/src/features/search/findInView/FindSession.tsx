import { useEffect, useRef, useState } from 'react';
import { FindBar, useEscapeLayer, appScrollIntoView } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { findSummaryOf } from '../../../shared/utils/findSummaryOf';
import type { ViewFind, ViewFindScope } from '../../../store/slices/search-index/state';
import { captureLocation } from '../../../store/slices/navigation/captureLocation';
import { locationKey } from '../../../store/slices/navigation/locationKey';
import { findMatchRanges } from './findMatchRanges';
import { pickTargetIndex } from './pickTargetIndex';
import { clearFindHighlights, paintFindHighlights } from './findHighlights';

const POLL_MS = 150;
const SETTLE_MS = 3_000;
const ROOTS = '[data-find-root]';

type Resolved = {
  readonly ranges: ReadonlyArray<Range>;
  readonly base: number;
};

const PANEL_ROOTS = '[data-drawer-card] [data-find-root]';

type QueryParams = {
  readonly query: string;
  readonly scope: ViewFindScope;
};

const collectRanges = ({ query, scope }: QueryParams): ReadonlyArray<Range> => {
  if (scope === 'panel') {
    return [...document.querySelectorAll(PANEL_ROOTS)].flatMap((root) =>
      findMatchRanges({ root, query }),
    );
  }
  const roots = [...document.querySelectorAll(ROOTS)];
  const scopes = roots.length > 0 ? roots : [document.body];
  return scopes.flatMap((root) => findMatchRanges({ root, query }));
};

const reducedMotion = (): boolean =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

type RangeParams = {
  readonly range: Range;
};

const revealRange = ({ range }: RangeParams): void => {
  const element = range.startContainer.parentElement;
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
  const [resolved, setResolved] = useState<Resolved | null>(null);
  const anchorKey = useRef<string | null>(null);
  const { query, target, scope, startedAt, steps, isTyped, focusSteps } = viewFind;

  useEscapeLayer(stopViewFind);

  useEffect(() => {
    let isCancelled = false;
    let lastCount = -1;
    const tick = (): void => {
      if (isCancelled) {
        return;
      }
      if (isTyped) {
        anchorKey.current = livePlaceKey();
        setResolved({
          ranges: query.trim() === '' ? [] : collectRanges({ query, scope }),
          base: 0,
        });
        return;
      }
      const ranges = collectRanges({ query, scope });
      const isSettled = ranges.length > 0 && ranges.length === lastCount;
      const isLate = Date.now() - startedAt > SETTLE_MS;
      lastCount = ranges.length;
      if (!isSettled && !isLate) {
        window.setTimeout(tick, POLL_MS);
        return;
      }
      anchorKey.current = livePlaceKey();
      setResolved({ ranges, base: pickTargetIndex({ ranges, target }) });
    };
    tick();
    return () => {
      isCancelled = true;
      clearFindHighlights();
    };
  }, [query, scope, target, startedAt, isTyped]);

  useEffect(() => {
    if (anchorKey.current !== null && anchorKey.current !== placeKey) {
      stopViewFind();
    }
  }, [placeKey, stopViewFind]);

  const total = resolved?.ranges.length ?? 0;
  const current = total === 0 ? -1 : wrap({ index: (resolved?.base ?? 0) + steps, total });

  useEffect(() => {
    const range = current < 0 ? undefined : resolved?.ranges[current];
    if (resolved === null || range === undefined) {
      clearFindHighlights();
      return;
    }
    paintFindHighlights({ ranges: resolved.ranges, current: range });
    revealRange({ range });
  }, [resolved, current]);

  const isIdle = resolved === null || query.trim() === '';
  const summary = isIdle ? '' : findSummaryOf({ count: total, index: current });

  return (
    <FindBar
      label="Find in view"
      placeholder="Find in this page"
      value={query}
      summary={summary}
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
