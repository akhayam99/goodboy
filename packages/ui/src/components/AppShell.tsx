import type { CSSProperties, ReactNode } from 'react';
import { cn } from '../cn';
import { DropLiveRegion } from '../dropRoom/DropLiveRegion';
import { DrawerColumn } from './DrawerColumn';
import type { DrawerPlacement, DrawerSizing } from '../drawerGeometry';
import type { DockGridSpec } from '../dockGridSpec';
import { ShellDockContext } from '../shellDockContext';
import { StageToolHostContext } from '../stageToolHostContext';
import { ShellRailContext } from '../shellRailContext';
import { StudioSlotContext } from '../studioSlotContext';
import { useResizableWidth } from '../useResizableWidth';
import { SplitHandle } from './SplitHandle';
import { SHEET_CLASSES } from '../sheet';
import {
  SIDEBAR_WIDTH_MAX_PX,
  SIDEBAR_WIDTH_MIN_PX,
  SIDEBAR_WIDTH_STORAGE_KEY,
  SIDEBAR_WIDTH_VAR,
  SHELL_RAIL_WIDTH_PX,
} from './ShellRail/shellRailGeometry';

export type AppShellProps = {
  readonly topBar?: ReactNode;
  readonly footer?: ReactNode;
  readonly leftRail?: ReactNode;
  readonly main: ReactNode;
  readonly drawer?: ReactNode;
  readonly stageTool?: ReactNode;
  readonly drawerSizing?: DrawerSizing;
  readonly dockGrid?: DockGridSpec | null;
  readonly detail?: ReactNode;
  readonly detailSizing?: DrawerSizing;
  readonly detailKind?: string | null;
  readonly isDetailParked?: boolean;
  readonly drawerPlacement?: DrawerPlacement;
  readonly pageMinWidth?: number;
  readonly studio?: ReactNode;
  readonly isDockInStudio?: boolean;
  readonly rightRail?: ReactNode;
  readonly help?: ReactNode;
  readonly isDrawerParked?: boolean;
  readonly className?: string;
};

export const COLLAPSED_RAIL_WIDTH = 44;

const STUDIO_SHEET_OWNED =
  '[&>[data-drawer-main]:has([data-studio-sheet-owner])]:rounded-none [&>[data-drawer-main]:has([data-studio-sheet-owner])]:border-0 [&>[data-drawer-main]:has([data-studio-sheet-owner])]:bg-transparent';

const STAGE_CELLS_OWNED =
  '[&>[data-drawer-main]:has([data-stage-cells])]:rounded-none [&>[data-drawer-main]:has([data-stage-cells])]:border-0 [&>[data-drawer-main]:has([data-stage-cells])]:bg-transparent [&>[data-drawer-main]:has([data-stage-cells])]:shadow-none';

type LayoutParams = {
  readonly hasLeftRail: boolean;
  readonly hasFooter: boolean;
};

type Layout = {
  readonly templateAreas: string;
  readonly templateColumns: string;
  readonly templateRows: string;
};

const buildLayout = ({ hasLeftRail, hasFooter }: LayoutParams): Layout => {
  const rows = hasFooter ? 'minmax(0,1fr) auto' : 'minmax(0,1fr)';
  if (!hasLeftRail) {
    return {
      templateAreas: hasFooter ? '"main" "footer"' : '"main"',
      templateColumns: 'minmax(0,1fr)',
      templateRows: rows,
    };
  }
  return {
    templateAreas: hasFooter ? '"left main" "footer footer"' : '"left main"',
    templateColumns: 'auto minmax(0,1fr)',
    templateRows: rows,
  };
};

export const AppShell = ({
  topBar,
  footer,
  leftRail,
  main,
  drawer,
  stageTool,
  drawerSizing,
  dockGrid = null,
  detail,
  detailSizing,
  detailKind = null,
  isDetailParked,
  drawerPlacement,
  pageMinWidth = 0,
  studio,
  isDockInStudio = false,
  rightRail,
  help,
  isDrawerParked,
  className,
}: AppShellProps) => {
  const hasFooter = footer != null;
  const hasLeftRail = leftRail != null;
  const isStudioShown = studio != null;
  const isHelpShown = help != null;
  const isDockHosted = isStudioShown && isDockInStudio;

  const sidebar = useResizableWidth<HTMLDivElement>({
    storageKey: SIDEBAR_WIDTH_STORAGE_KEY,
    defaultWidth: SHELL_RAIL_WIDTH_PX.sidebar,
    min: SIDEBAR_WIDTH_MIN_PX,
    max: SIDEBAR_WIDTH_MAX_PX,
    cssVar: SIDEBAR_WIDTH_VAR,
  });
  const layout = buildLayout({ hasLeftRail, hasFooter });
  const gridStyle = {
    ...sidebar.style,
    gridTemplateAreas: layout.templateAreas,
    gridTemplateColumns: layout.templateColumns,
    gridTemplateRows: layout.templateRows,
  } satisfies CSSProperties;

  return (
    <div
      data-app-backdrop=""
      className="flex h-screen max-h-full w-screen max-w-full flex-col overflow-clip bg-backdrop"
    >
      <DropLiveRegion />
      {topBar != null ? <div className="shrink-0 frame-ink">{topBar}</div> : null}
      <div
        ref={sidebar.targetRef}
        className={cn('grid min-h-0 w-full flex-1 overflow-hidden text-foreground', className)}
        style={gridStyle}
      >
        {hasLeftRail ? (
          <aside
            className="relative flex min-h-0 min-w-0 flex-col frame-ink"
            style={{ gridArea: 'left' }}
          >
            <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">{leftRail}</div>
            <div className="absolute inset-y-0 -right-1 z-10 flex">
              <SplitHandle {...sidebar.handleProps} ariaLabel="Resize sidebar" />
            </div>
          </aside>
        ) : null}
        <main
          className={cn(
            'flex min-h-0 min-w-0 flex-row',
            isHelpShown && 'gap-tight',
            'pr-tight',
            !hasLeftRail && 'pl-tight',
          )}
          style={{ gridArea: 'main' }}
        >
          <DrawerColumn
            main={
              <div className="flex min-h-0 min-w-0 flex-1">
                <div
                  data-studio-host=""
                  className="relative isolate flex min-h-0 min-w-0 flex-1 flex-col"
                >
                  <div
                    data-studio-main=""
                    className="flex min-h-0 min-w-0 flex-1 flex-col"
                    inert={isStudioShown}
                  >
                    <ShellRailContext.Provider value={rightRail != null || isStudioShown}>
                      <StageToolHostContext.Provider value={stageTool ?? null}>
                        {main}
                      </StageToolHostContext.Provider>
                    </ShellRailContext.Provider>
                  </div>
                  {isStudioShown ? (
                    <div
                      data-studio-slot="content"
                      className="absolute inset-0 z-studio flex min-h-0 min-w-0 flex-col overflow-hidden bg-background empty:hidden has-[[data-studio-sheet-owner]]:bg-canvas"
                    >
                      <StudioSlotContext.Provider value>
                        <ShellDockContext.Provider
                          value={isDockHosted ? { node: drawer ?? null, grid: dockGrid } : null}
                        >
                          {studio}
                        </ShellDockContext.Provider>
                      </StudioSlotContext.Provider>
                    </div>
                  ) : null}
                </div>
                {rightRail}
              </div>
            }
            drawer={isDockHosted ? null : (drawer ?? null)}
            dockGrid={isDockHosted ? null : dockGrid}
            sizing={drawerSizing}
            detail={detail ?? null}
            detailSizing={detailSizing}
            detailKind={detailKind}
            isDetailParked={isDetailParked ?? isStudioShown}
            placement={drawerPlacement}
            pageMinWidth={isStudioShown ? 0 : pageMinWidth}
            isParked={isDrawerParked ?? isStudioShown}
            frame="sheet"
            hasRightInset
            className={cn(STUDIO_SHEET_OWNED, isStudioShown ? null : STAGE_CELLS_OWNED)}
            ariaLabel="Side panel"
            resizeLabel="Resize side panel"
          />
          {isHelpShown ? (
            <aside
              aria-label="Help"
              data-container="help"
              className={cn(
                'flex min-h-0 w-96 shrink-0 flex-col overflow-hidden bg-background motion-safe:animate-sheet-in',
                SHEET_CLASSES.pushed,
              )}
            >
              {help}
            </aside>
          ) : null}
        </main>
        {hasFooter ? (
          <div className="shrink-0 frame-ink" style={{ gridArea: 'footer' }}>
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
};
