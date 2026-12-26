import { useEffect, useLayoutEffect, useRef } from 'react';
import { TriangleAlert } from '@goodboy/ui/icons';
import { FOCUS_RING, ICON_SIZE, ScrollFade, cn, tintClasses, useBoxWidth } from '@goodboy/ui';
import type { CommandReading } from '../../hooks/useCommandReading';
import { wholeOnPage } from '../../commandText/wholeOnPage';
import { CommandRows } from './CommandRows';

type Props = {
  readonly reading: CommandReading;
};

const PROBE = '0'.repeat(50);

const END_SLACK_PX = 4;

type ElementParams = {
  readonly element: HTMLElement;
};

const isOnScreen = ({ element }: ElementParams): boolean => {
  const { top, bottom } = element.getBoundingClientRect();
  return bottom >= 0 && top <= window.innerHeight;
};

const UNSEEN = "It holds characters you can't normally see. They are marked.";

const warningIcon = tintClasses('warning').icon;

export const CommandToAllow = ({ reading }: Props) => {
  const { id, text, place, lineCount, isAllRead, isRevealed, measure, setInView } = reading;
  const hasText = text !== null;
  const box = useBoxWidth();
  const probeRef = useRef<HTMLSpanElement>(null);
  const blockRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef(measure);
  useLayoutEffect(() => {
    measureRef.current = measure;
  });
  useLayoutEffect(() => {
    const probe = probeRef.current;
    const rows = probe?.parentElement?.getBoundingClientRect().width ?? 0;
    const char = (probe?.getBoundingClientRect().width ?? 0) / PROBE.length;
    if (rows > 0 && char > 0) {
      measureRef.current({ columns: Math.max(1, Math.floor(rows / char)) });
    }
  }, [box.width]);
  useEffect(
    () => (isAllRead && text !== null ? wholeOnPage.tell({ id, text }) : undefined),
    [id, isAllRead, text],
  );
  useEffect(() => {
    const block = blockRef.current;
    setInView({ isInView: block === null || isOnScreen({ element: block }) });
    if (block === null || typeof IntersectionObserver === 'undefined') {
      return () => setInView({ isInView: false });
    }
    const observer = new IntersectionObserver((entries) => {
      setInView({ isInView: entries.at(-1)?.isIntersecting === true });
    });
    observer.observe(block);
    return () => {
      observer.disconnect();
      setInView({ isInView: false });
    };
  }, [hasText, setInView]);
  useEffect(() => {
    if (isRevealed) {
      blockRef.current?.focus({ preventScroll: true });
    }
  }, [isRevealed]);
  if (text === null) {
    return null;
  }
  const readEnd = (): void => {
    const viewport = viewportRef.current;
    if (
      viewport !== null &&
      viewport.scrollTop + viewport.clientHeight >= viewport.scrollHeight - END_SLACK_PX
    ) {
      reading.reachEnd();
    }
  };
  const rows = (
    <div ref={box.ref} className="flex min-w-0 flex-col gap-tight">
      <CommandRows lines={reading.first} />
      {reading.hiddenCount === 0 ? null : (
        <span
          data-command-gap=""
          className="rounded-sm bg-subtle py-1 text-center font-sans text-meta text-muted-foreground"
        >
          {reading.hiddenCount} lines not shown
        </span>
      )}
      {reading.last.length === 0 ? null : <CommandRows lines={reading.last} />}
    </div>
  );
  return (
    <div className="flex min-w-0 flex-col gap-tight">
      <div
        ref={blockRef}
        role="group"
        aria-label={reading.isEdit ? 'What will change' : 'What will run'}
        tabIndex={-1}
        data-decision-command=""
        className={cn(
          'flex min-w-0 flex-col gap-1 rounded-md bg-elevated px-3 py-2 text-code text-foreground',
          FOCUS_RING,
        )}
      >
        {place === null && lineCount === 1 ? null : (
          <div className="flex min-w-0 items-baseline justify-between gap-default font-sans text-meta text-muted-foreground">
            <span className="min-w-0 wrap-anywhere">{place}</span>
            {lineCount === 1 ? null : (
              <span className="shrink-0 tabular-nums">{lineCount} lines</span>
            )}
          </div>
        )}
        <div className="relative h-0 min-w-0 pl-4" aria-hidden>
          <div className="relative overflow-hidden">
            <span ref={probeRef} className="invisible absolute select-none">
              {PROBE}
            </span>
          </div>
        </div>
        {reading.path.length === 0 ? null : <CommandRows lines={reading.path} />}
        {reading.isScrolling ? (
          <ScrollFade
            className="max-h-96"
            viewportRef={viewportRef}
            onViewportScroll={readEnd}
            isPageScroller={false}
            fadeSize="h-6"
          >
            {rows}
          </ScrollFade>
        ) : (
          rows
        )}
        {reading.isOutsideSandbox ? (
          <p data-command-sandbox="" className={cn('font-sans text-meta', warningIcon)}>
            Runs outside the sandbox
          </p>
        ) : null}
        {reading.runNote === null ? null : (
          <p data-command-run-note="" className="font-sans text-meta text-muted-foreground">
            {reading.runNote}
          </p>
        )}
      </div>
      {reading.hasUnseen ? (
        <p className="flex min-w-0 items-center gap-tight text-ui text-foreground">
          <TriangleAlert size={ICON_SIZE.control} aria-hidden className={warningIcon} />
          {UNSEEN}
        </p>
      ) : null}
    </div>
  );
};
