import { useContext, useRef, type ReactNode } from 'react';
import { cn } from '../cn';
import { HeadFoldContext } from '../headFoldContext';
import { useHeaderReveal } from '../useHeaderReveal';
import { ClaimedScrollerContext } from '../useHeaderReveal/claimedScrollerContext';
import { HeaderRevealContext } from '../useHeaderReveal/headerRevealContext';

type Props = {
  readonly header: ReactNode;
  readonly pinned?: ReactNode;
  readonly resetKey?: string | null;
  readonly surface?: 'background' | 'subtle' | 'panel';
  readonly hasLanes?: boolean;
  readonly isUnderHead?: boolean;
  readonly children: ReactNode;
};

const SURFACE_CLASS = {
  background: 'sticky-surface',
  subtle: 'sticky-surface-subtle',
  panel: 'sticky-surface-panel',
} as const satisfies Record<NonNullable<Props['surface']>, string>;

const HEAD_SURFACE = 'sticky-surface-head';

export const RevealRegion = ({
  header,
  pinned,
  resetKey = null,
  surface = 'background',
  hasLanes = false,
  isUnderHead = false,
  children,
}: Props) => {
  const regionRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const pinnedRef = useRef<HTMLDivElement>(null);
  const headFold = useContext(HeadFoldContext);
  const reveal = useHeaderReveal({
    regionRef,
    headerRef,
    bodyRef,
    pinnedRef,
    resetKey,
    hasLanes,
    fold: isUnderHead ? headFold : null,
  });

  return (
    <div
      ref={regionRef}
      data-slot="reveal-region"
      className="group/reveal relative flex min-h-0 min-w-0 flex-1 flex-col overflow-clip"
    >
      <HeaderRevealContext.Provider value={null}>
        {pinned === undefined && !isUnderHead ? null : (
          <div
            ref={pinnedRef}
            data-slot="reveal-overlay"
            className={cn(
              'absolute inset-x-0 top-0 z-30',
              isUnderHead && cn(HEAD_SURFACE, 'pt-[var(--head-inset,0px)]'),
            )}
          >
            {pinned}
          </div>
        )}
        <div
          ref={headerRef}
          data-slot="reveal-header"
          className={cn(
            'absolute inset-x-0 top-[var(--reveal-top,0px)] z-20',
            isUnderHead ? HEAD_SURFACE : SURFACE_CLASS[surface],
            'motion-safe:transition-[top] motion-safe:duration-(--reveal-duration) motion-safe:ease-(--reveal-ease)',
          )}
        >
          {header}
        </div>
      </HeaderRevealContext.Provider>
      <HeaderRevealContext.Provider value={reveal}>
        <ClaimedScrollerContext.Provider value={false}>
          <div
            ref={bodyRef}
            data-slot="reveal-body"
            className={cn(
              'flex min-h-0 min-w-0 flex-1 flex-col pt-[var(--reveal-pad,0px)] transition-none',
              'group-data-[reveal=slide]/reveal:h-[calc(100%+var(--reveal-shift,0px))] group-data-[reveal=slide]/reveal:flex-none',
              'relative group-data-[reveal=slide]/reveal:top-[calc(var(--reveal-shift,0px)*-1)]',
              'motion-safe:duration-(--reveal-duration) motion-safe:ease-(--reveal-ease) group-data-[reveal=slide]/reveal:motion-safe:transition-[top,height]',
            )}
          >
            {children}
          </div>
        </ClaimedScrollerContext.Provider>
      </HeaderRevealContext.Provider>
    </div>
  );
};
