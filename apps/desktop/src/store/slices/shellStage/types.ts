import type { SessionId, WorkspaceId } from '@goodboy/types';
import type { DockMoveTarget, PanePath, PaneSide } from '@goodboy/ui';
import type { StudioPlace } from '../navigation/studio';
import type { StagePlaceId, StageViewId } from './stagePlaceIds';
import type { ShellStageState } from './state';

export type { SetFn } from '../../slice-types';

export type StageOutcome = {
  readonly isDone: boolean;
  readonly sentence: string | null;
};

export type StageRoom = {
  readonly width: number;
  readonly height: number;
};

type WorkspaceParams = {
  readonly workspaceId: WorkspaceId;
};

type OpenBesideParams = WorkspaceParams & {
  readonly anchorId: StageViewId;
  readonly viewId: StageViewId;
  readonly side: PaneSide;
  readonly title: string;
  readonly room?: StageRoom;
};

type PlaceToolParams = WorkspaceParams & {
  readonly key: string;
  readonly soloId: StageViewId | null;
  readonly anchorId: string;
  readonly side: PaneSide;
  readonly title: string;
  readonly room?: StageRoom;
};

type ReturnToolParams = WorkspaceParams & {
  readonly key: string;
  readonly title: string;
  readonly target?: DockMoveTarget;
};

type ShowHereParams = WorkspaceParams & {
  readonly targetId: StageViewId;
  readonly viewId: StageViewId;
  readonly title?: string;
};

type SwapParams = WorkspaceParams & {
  readonly first: StageViewId;
  readonly second: StageViewId;
  readonly title: string;
};

type CloseCellParams = WorkspaceParams & {
  readonly viewId: StageViewId;
  readonly title: string;
};

type ResizeParams = WorkspaceParams & {
  readonly path: PanePath;
  readonly weights: ReadonlyArray<number>;
};

type MoveCellParams = WorkspaceParams & {
  readonly viewId: StageViewId;
  readonly side: PaneSide;
};

type MaximizeParams = WorkspaceParams & {
  readonly viewId: StageViewId | null;
};

type StageStudioParams = {
  readonly placeId: StagePlaceId;
  readonly studio: StudioPlace;
};

type FocusPlaceParams = {
  readonly placeId: StagePlaceId | null;
};

type ApartParams = {
  readonly sessionId: SessionId | null;
};

type RetireToolsParams = WorkspaceParams & {
  readonly keys: ReadonlyArray<string>;
};

export type StageRetirement = {
  readonly restore: () => Promise<boolean>;
};

type ReconcileParams = WorkspaceParams & {
  readonly liveIds: ReadonlyArray<SessionId>;
};

export type ShellStageSlice = ShellStageState & {
  loadShellStage(params: WorkspaceParams): Promise<void>;
  openBesideOnStage(params: OpenBesideParams): Promise<StageOutcome>;
  placeToolOnStage(params: PlaceToolParams): Promise<StageOutcome>;
  returnToolFromStage(params: ReturnToolParams): Promise<StageOutcome>;
  showViewOnStage(params: ShowHereParams): Promise<StageOutcome>;
  swapOnStage(params: SwapParams): Promise<StageOutcome>;
  closeStageCell(params: CloseCellParams): Promise<StageOutcome>;
  resizeStage(params: ResizeParams): Promise<StageOutcome>;
  moveStageCell(params: MoveCellParams): Promise<StageOutcome>;
  retireStageTools(params: RetireToolsParams): Promise<StageRetirement | null>;
  clearShellStage(params: WorkspaceParams): Promise<StageRetirement | null>;
  reconcileShellStage(params: ReconcileParams): Promise<void>;
  clearShellStageNotice(params: WorkspaceParams): void;
  setStageMaximized(params: MaximizeParams): void;
  focusStagePlace(params: FocusPlaceParams): void;
  setStageApart(params: ApartParams): void;
  setStageStudio(params: StageStudioParams): void;
};
