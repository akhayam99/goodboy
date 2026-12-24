import { useContext, type ReactElement, type ReactNode } from 'react';
import { cn } from '../../cn';
import type { FramePage } from '../../frameGeometry';
import { PANE_RHYTHM } from '../../paneRhythm';
import { PageColumn, type PageColumnWidth } from '../PageColumn';
import type { PageBack } from '../PageHead';
import { PageHeadSlotContext } from './pageHeadSlotContext';
import { PageTitle } from './PageTitle';
import { UnderTrailContext } from './underTrailContext';
import { useInheritedPaneActions } from './paneActionsContext';
import { useInheritedPaneTabs } from './paneTabsContext';
import { pageWidthOf } from './pageWidthOf';

type BaseProps = {
  readonly page?: FramePage;
  readonly width?: PageColumnWidth;
  readonly isOnColumn?: boolean;
  readonly isPinned?: boolean;
  readonly rhythm?: 'title' | 'section';
  readonly tabs?: ReactNode;
  readonly animationClassName?: string;
  readonly back?: PageBack | undefined;
};

type TitleProps = {
  readonly title?: ReactNode;
  readonly badge?: ReactNode;
  readonly meta?: ReactNode;
  readonly description?: ReactNode;
  readonly actions?: ReactNode;
  readonly guide?: ReactNode;
  readonly toolbar?: ReactNode;
  readonly subheader?: ReactNode;
  readonly row?: undefined;
};

type RowProps = {
  readonly row: ReactElement;
  readonly title?: undefined;
  readonly badge?: undefined;
  readonly meta?: undefined;
  readonly description?: undefined;
  readonly actions?: undefined;
  readonly guide?: undefined;
  readonly toolbar?: undefined;
  readonly subheader?: undefined;
};

export type PageHeaderProps = BaseProps & (TitleProps | RowProps);

export const PageHeader = (props: PageHeaderProps) => {
  const {
    page,
    width,
    isOnColumn = false,
    isPinned = false,
    rhythm = 'title',
    animationClassName = 'motion-safe:animate-studio-in',
  } = props;
  const slot = useContext(PageHeadSlotContext);
  const inheritedTabs = useInheritedPaneTabs();
  const tabs = props.tabs ?? inheritedTabs;
  const isUnderTrail = useContext(UnderTrailContext);
  const inheritedActions = useInheritedPaneActions();
  const titleActions =
    inheritedActions == null ? (
      props.actions
    ) : (
      <>
        {props.actions}
        {props.guide}
        {inheritedActions}
      </>
    );
  const guide = inheritedActions == null ? props.guide : undefined;
  const hasTitleRow = props.title != null || titleActions != null || props.guide != null;
  const isEmpty =
    props.row === undefined &&
    !hasTitleRow &&
    props.toolbar == null &&
    props.subheader == null &&
    tabs == null;
  if (isEmpty) {
    return null;
  }
  const titleRow = hasTitleRow ? (
    <PageTitle
      back={props.back}
      title={props.title}
      badge={props.badge}
      meta={props.meta}
      description={props.description}
      actions={titleActions}
      guide={guide}
    />
  ) : null;
  const isTitleAlone =
    props.row === undefined && props.toolbar == null && props.subheader == null && tabs == null;
  if (slot !== null && isTitleAlone) {
    return titleRow;
  }
  const header = (
    <div
      data-slot="pane-header"
      data-page-header=""
      data-page={page}
      data-rhythm={rhythm}
      data-under-trail={isUnderTrail ? '' : undefined}
      data-pinned={isPinned ? '' : undefined}
      className={cn(
        'flex min-w-0 shrink-0 flex-col',
        !isPinned && PANE_RHYTHM.below[rhythm],
        !isPinned && !isUnderTrail && PANE_RHYTHM.headerInset,
      )}
    >
      <div
        className={cn(
          'flex min-w-0 flex-col',
          props.toolbar == null ? PANE_RHYTHM.head.block : 'gap-0',
          animationClassName,
        )}
      >
        {props.row !== undefined ? (
          props.row
        ) : (
          <>
            {titleRow}
            {props.toolbar != null ? (
              <div
                data-slot="pane-toolbar"
                className="flex min-h-9 min-w-0 flex-wrap items-center gap-tight empty:hidden"
              >
                {props.toolbar}
              </div>
            ) : null}
            {props.subheader ?? null}
          </>
        )}
        {tabs != null ? <div className="flex min-w-0 items-center">{tabs}</div> : null}
      </div>
    </div>
  );
  if (isOnColumn) {
    return header;
  }
  return <PageColumn width={pageWidthOf({ page, width })}>{header}</PageColumn>;
};
