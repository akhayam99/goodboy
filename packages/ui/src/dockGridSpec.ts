import type { ReactNode } from 'react';
import type { IconGlyph } from './icons';
import type { SegmentNodeParams } from './components/SegmentedTabs';
import type { DockMoveTarget, DockMoveUnit } from './dockMoveTarget';
import type { DockPanelPlace } from './dockPanelPlace';
import type { DockStageSource } from './dockStageSpot';
import type { DrawerSizing } from './drawerGeometry';
import type { DockFold } from './useDockFoldReport';

export const DOCK_FOCUS_PAGE = 'page';

export const DOCK_FOCUS_DETAIL = 'detail';

export type DockGridCell = {
  readonly key: string;
  readonly sizing: DrawerSizing;
  readonly savedWidth?: number;
  readonly rowMin?: number;
  readonly hasActivity?: boolean;
  readonly label?: string;
  readonly ariaLabel?: string;
  readonly tooltip?: string;
  readonly icon?: IconGlyph;
  readonly hint?: string;
  readonly tabNode?: (params: SegmentNodeParams) => ReactNode;
  readonly tabAdd?: ReactNode;
  readonly tabs?: DockCellTabList;
  readonly canGroup?: boolean;
};

export type DockCellTabList = {
  readonly keys: ReadonlyArray<string>;
  readonly active: string;
  readonly members: ReadonlyArray<DockGridCell>;
};

type KeyParams = {
  readonly key: string;
};

export type DockGridResize = KeyParams & {
  readonly width: number;
};

export type DockGridSplit = {
  readonly keys: ReadonlyArray<string>;
  readonly share: number | null;
};

export type DockGridMove = {
  readonly key: string;
  readonly unit: DockMoveUnit;
  readonly target: DockMoveTarget;
  readonly isKeyboard?: boolean;
};

export type DockGridBottomResize = {
  readonly height: number;
};

export type DockBottomSpec = {
  readonly cells: ReadonlyArray<DockGridCell>;
  readonly height: number | null;
  readonly onResize?: (params: DockGridBottomResize) => void;
};

export type DockGridSpec = {
  readonly columns: ReadonlyArray<ReadonlyArray<DockGridCell>>;
  readonly bottom?: DockBottomSpec;
  readonly incoming?: ReadonlyArray<DockGridCell>;
  readonly focus: string;
  readonly splits?: Readonly<Record<string, number>>;
  readonly foldOrder?: ReadonlyArray<string>;
  readonly scope?: string;
  readonly stage?: DockStageSource;
  readonly maximized?: string | null;
  readonly isPageYielded?: boolean;
  readonly onFocus: (params: KeyParams) => void;
  readonly onClose?: (params: KeyParams) => void;
  readonly onResize?: (params: DockGridResize) => void;
  readonly onSplit?: (params: DockGridSplit) => void;
  readonly onMove?: (params: DockGridMove) => void | Promise<boolean>;
  readonly placesOf?: (params: KeyParams) => ReadonlyArray<DockPanelPlace>;
  readonly onFold?: (params: DockFold) => void;
  readonly onMaximize?: (params: KeyParams) => void;
  readonly onRestore?: () => void;
};
