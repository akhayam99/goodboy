import { useContext, useState, type ReactNode } from 'react';
import { cn } from '../../cn';
import { PANE_RHYTHM } from '../../paneRhythm';
import { UnderHeadContext } from '../../underHeadContext';
import { HeaderRevealContext } from '../../useHeaderReveal/headerRevealContext';
import { PinnedInsetContext } from '../../useHeaderReveal/pinnedInsetContext';
import { PageColumn, type PageColumnWidth } from '../PageColumn';
import { RevealRegion } from '../RevealRegion';
import { ScrollFade } from '../ScrollFade';
import { PageTrailContext } from './pageTrailContext';
import { UnderTrailContext } from './underTrailContext';

type Props = {
  readonly width: PageColumnWidth;
  readonly header: ReactNode;
  readonly banner: ReactNode;
  readonly lead: ReactNode;
  readonly isHeaderPinned: boolean;
  readonly dockBlock: ReactNode;
  readonly isSelfScroll: boolean;
  readonly resetKey: string | null;
  readonly contentKey: string | null;
  readonly animationClassName: string;
  readonly children: ReactNode;
};

export const RevealPane = ({
  width,
  header,
  banner,
  lead,
  isHeaderPinned,
  dockBlock,
  isSelfScroll,
  resetKey,
  contentKey,
  animationClassName,
  children,
}: Props) => {
  const [fill, setFill] = useState<HTMLDivElement | null>(null);
  const [firstContentKey] = useState(contentKey);
  const [hasSwapped, setHasSwapped] = useState(false);
  if (!hasSwapped && contentKey !== firstContentKey) {
    setHasSwapped(true);
  }
  const swapClassName = hasSwapped ? 'motion-safe:animate-fade-in' : undefined;
  const trail = useContext(PageTrailContext);
  const isOuterUnderTrail = useContext(UnderTrailContext);
  const isUnderHead = useContext(UnderHeadContext);
  const hasTrail = trail != null;
  const isUnderTrail = isOuterUnderTrail || hasTrail;
  const isEvenInset = hasTrail || isHeaderPinned;
  const headerBlock = (
    <UnderTrailContext.Provider value={isUnderTrail}>{header}</UnderTrailContext.Provider>
  );
  const pinned =
    !isEvenInset && lead == null ? null : (
      <div
        data-slot="reveal-pinned"
        className={cn(
          !isUnderHead && 'sticky-surface',
          !isEvenInset && 'has-[[data-slot=pane-lead]:empty]:hidden',
        )}
      >
        <PageColumn
          width={width}
          className={cn(
            'flex flex-col',
            PANE_RHYTHM.head.block,
            !isOuterUnderTrail && (isEvenInset ? PANE_RHYTHM.pinnedInset : PANE_RHYTHM.headerInset),
            isOuterUnderTrail && isHeaderPinned && PANE_RHYTHM.pinnedUnderBand,
            animationClassName,
          )}
        >
          {hasTrail ? (
            <div data-slot="page-trail" className="flex h-6 min-w-0 items-center">
              {trail}
            </div>
          ) : null}
          {lead == null ? null : (
            <div
              data-slot="pane-lead"
              className={cn('flex min-w-0 flex-col empty:hidden', PANE_RHYTHM.head.block)}
            >
              {lead}
            </div>
          )}
          {isHeaderPinned ? headerBlock : null}
          {isHeaderPinned && banner !== null ? (
            <div className="has-[[data-slot=pane-banner]:empty]:hidden">{banner}</div>
          ) : null}
        </PageColumn>
      </div>
    );

  return (
    <HeaderRevealContext.Provider value={null}>
      <PinnedInsetContext.Provider value={null}>
        <UnderHeadContext.Provider value={false}>
          <div
            data-under-head={isUnderHead ? '' : undefined}
            className={cn(
              '@container flex min-h-0 min-w-0 flex-col',
              isUnderHead
                ? 'relative -top-[var(--head-inset,0px)] h-[calc(100%+var(--head-inset,0px))] flex-none'
                : 'h-full flex-1',
            )}
          >
            <RevealRegion
              isUnderHead={isUnderHead}
              resetKey={resetKey}
              pinned={pinned}
              header={
                isHeaderPinned ? null : (
                  <PageColumn width={width}>
                    {headerBlock}
                    {banner === null ? null : (
                      <div
                        className={cn(
                          PANE_RHYTHM.below.section,
                          'has-[[data-slot=pane-banner]:empty]:hidden',
                        )}
                      >
                        {banner}
                      </div>
                    )}
                  </PageColumn>
                )
              }
            >
              {isSelfScroll ? (
                <div
                  data-slot="pane-body"
                  className="flex min-h-0 min-w-0 flex-1 flex-col pt-[var(--reveal-inset,0px)]"
                >
                  <div
                    key={contentKey ?? undefined}
                    ref={setFill}
                    data-slot="pane-fill"
                    className={cn('flex min-h-0 min-w-0 flex-1 flex-col', swapClassName)}
                  >
                    <PinnedInsetContext.Provider value={fill}>
                      {children}
                    </PinnedInsetContext.Provider>
                  </div>
                </div>
              ) : (
                <ScrollFade className="min-h-0 flex-1" fadeSize={24} isUnderPinned>
                  <PageColumn width={width} className="pb-inset">
                    <div
                      key={contentKey ?? undefined}
                      data-slot="pane-body"
                      className={cn(PANE_RHYTHM.stack, swapClassName ?? animationClassName)}
                    >
                      {children}
                    </div>
                  </PageColumn>
                </ScrollFade>
              )}
            </RevealRegion>
            {dockBlock}
          </div>
        </UnderHeadContext.Provider>
      </PinnedInsetContext.Provider>
    </HeaderRevealContext.Provider>
  );
};
