import { useContext, type ReactElement, type ReactNode } from 'react';
import type { FramePage } from '../../frameGeometry';
import { Divider } from '../Divider';
import type { PageBack } from '../PageHead';
import { PageColumn, type PageColumnWidth } from '../PageColumn';
import { PageHeader } from './PageHeader';
import { pageWidthOf } from './pageWidthOf';
import { PaneActionsContext } from './paneActionsContext';
import { PaneBannerContext } from './paneBannerContext';
import { PaneTabsContext } from './paneTabsContext';
import { PageHeadSlotContext } from './pageHeadSlotContext';
import { RevealPane } from './RevealPane';

type BaseProps = {
  readonly animationClassName?: string;
  readonly scroll?: 'body' | 'self';
  readonly revealKey?: string;
  readonly contentKey?: string;
  readonly tabs?: ReactNode;
  readonly dock?: ReactNode;
  readonly dockEdge?: 'line' | 'space';
  readonly lead?: ReactNode;
  readonly back?: PageBack | undefined;
  readonly isHeaderPinned?: boolean;
  readonly headerRhythm?: 'title' | 'section';
  readonly page?: FramePage;
  readonly width?: PageColumnWidth;
  readonly children: ReactNode;
};

type TitleHeaderProps = {
  readonly title?: ReactNode;
  readonly badge?: ReactNode;
  readonly meta?: ReactNode;
  readonly description?: ReactNode;
  readonly actions?: ReactNode;
  readonly guide?: ReactNode;
  readonly toolbar?: ReactNode;
  readonly subheader?: ReactNode;
  readonly header?: undefined;
};

type CustomHeaderProps = {
  readonly header: ReactElement;
  readonly title?: undefined;
  readonly badge?: undefined;
  readonly meta?: undefined;
  readonly description?: undefined;
  readonly actions?: undefined;
  readonly guide?: undefined;
  readonly toolbar?: undefined;
  readonly subheader?: undefined;
};

type Props = BaseProps & (TitleHeaderProps | CustomHeaderProps);

export const PaneShell = (props: Props) => {
  const {
    animationClassName = 'motion-safe:animate-studio-in',
    scroll = 'body',
    revealKey,
    contentKey,
    tabs,
    dock,
    dockEdge = 'line',
    lead,
    back,
    isHeaderPinned = back !== undefined,
    headerRhythm = 'title',
    page,
    width: widthOverride,
    children: content,
  } = props;
  const width = pageWidthOf({ page, width: widthOverride });
  const inheritedBanner = useContext(PaneBannerContext);
  const banner =
    inheritedBanner == null ? null : (
      <div data-slot="pane-banner" className="min-w-0 shrink-0 empty:hidden">
        {inheritedBanner}
      </div>
    );
  const children = (
    <PaneActionsContext.Provider value={null}>
      <PaneTabsContext.Provider value={null}>
        <PaneBannerContext.Provider value={null}>
          <PageHeadSlotContext.Provider value={null}>{content}</PageHeadSlotContext.Provider>
        </PaneBannerContext.Provider>
      </PaneTabsContext.Provider>
    </PaneActionsContext.Provider>
  );
  const headerAnimation = isHeaderPinned ? '' : animationClassName;
  const header =
    props.header !== undefined ? (
      <PageHeader
        isOnColumn
        isPinned={isHeaderPinned}
        rhythm={headerRhythm}
        tabs={tabs}
        animationClassName={headerAnimation}
        row={props.header}
        {...(page !== undefined && { page })}
      />
    ) : (
      <PageHeader
        isOnColumn
        isPinned={isHeaderPinned}
        rhythm={headerRhythm}
        tabs={tabs}
        back={back}
        animationClassName={headerAnimation}
        title={props.title}
        badge={props.badge}
        meta={props.meta}
        description={props.description}
        actions={props.actions}
        guide={props.guide}
        toolbar={props.toolbar}
        subheader={props.subheader}
        {...(page !== undefined && { page })}
      />
    );

  const dockBlock =
    dock != null ? (
      <>
        {dockEdge === 'line' ? <Divider /> : null}
        <div data-slot="pane-dock" data-dock-edge={dockEdge} className="shrink-0">
          <PageColumn width={width} className="flex flex-col py-4">
            {dock}
          </PageColumn>
        </div>
      </>
    ) : null;

  return (
    <RevealPane
      width={width}
      header={header}
      banner={banner}
      lead={lead}
      isHeaderPinned={isHeaderPinned}
      dockBlock={dockBlock}
      isSelfScroll={scroll === 'self'}
      resetKey={revealKey ?? null}
      contentKey={contentKey ?? null}
      animationClassName={animationClassName}
    >
      {children}
    </RevealPane>
  );
};
