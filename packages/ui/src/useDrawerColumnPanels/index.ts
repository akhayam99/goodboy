import type { RefObject } from 'react';
import { panelAsideWidthOf, type DrawerMode, type PanelPairLayout } from '../drawerGeometry';
import { DRAWER_PANEL_VARS, type PanelVars } from '../drawerPanelVars';
import { useDrawerPanel, type DrawerPanel } from '../useDrawerPanel';
import { useDrawerPreview } from '../useDrawerPreview';
import { useSnapAfterFloat } from '../useSnapAfterFloat';

type Preview = ReturnType<typeof useDrawerPreview>;

type Params = {
  readonly layout: PanelPairLayout;
  readonly preview: Preview;
  readonly asideRef: RefObject<HTMLElement | null>;
  readonly railWidth: number;
  readonly isOpen: boolean;
  readonly isParked: boolean;
  readonly isDetailOpen: boolean;
  readonly isDetailParked: boolean;
  readonly isHandedOver: boolean;
};

type DrawerColumnPanels = {
  readonly mode: DrawerMode;
  readonly isOverlay: boolean;
  readonly dockPanel: DrawerPanel;
  readonly detailPanel: DrawerPanel;
  readonly isDockShown: boolean;
  readonly isDetailShown: boolean;
  readonly isDetailOverPage: boolean;
  readonly isAnyExiting: boolean;
  readonly isFloating: boolean;
  readonly isDetailFloating: boolean;
  readonly isDetailOver: boolean;
  readonly detailPx: number;
  readonly asideWidth: number;
  readonly asideStyle: PanelVars;
};

export const useDrawerColumnPanels = ({
  layout,
  preview,
  asideRef,
  railWidth,
  isOpen,
  isParked,
  isDetailOpen,
  isDetailParked,
  isHandedOver,
}: Params): DrawerColumnPanels => {
  const mode: DrawerMode = isOpen || isDetailOpen ? layout.mode : 'closed';
  const isOverlay = mode === 'overlay';
  const isDetailOver = layout.isDetailOver && !isOverlay;
  const dockPanel = useDrawerPanel({ isOpen, layoutMode: layout.mode, isParked, isHandedOver });
  const detailPanel = useDrawerPanel({
    isOpen: isDetailOpen,
    layoutMode: isDetailOver ? 'overlay' : layout.mode,
    isParked: isDetailParked,
  });
  const isDockShown = isOpen && !isParked;
  const isDetailShown = isDetailOpen && !isDetailParked;
  const isDetailOverPage = isDetailOver || (detailPanel.isOverlayExit && !isOverlay);
  const isOverlayExit = dockPanel.isOverlayExit || (detailPanel.isOverlayExit && isOverlay);
  const isAnyExiting = dockPanel.exit.isExiting || detailPanel.exit.isExiting;
  const isFloating = (isOverlay && (isDockShown || isDetailShown)) || isOverlayExit;
  const isDetailFloating = isFloating || isDetailOverPage;
  useSnapAfterFloat({ ref: asideRef, isFloating });
  const dockPx = isDockShown || (dockPanel.isOverlayExit && !isParked) ? layout.dock.width : 0;
  const detailPx =
    isDetailShown || (detailPanel.isOverlayExit && !isDetailParked) ? layout.detail.width : 0;
  const pushedDetailPx = isDetailOverPage ? 0 : detailPx;
  preview.live.current = {
    mode,
    rail: railWidth,
    dock: dockPx,
    detail: pushedDetailPx,
    isDetailOver: isDetailOverPage,
  };
  const asideWidth = panelAsideWidthOf({
    dockWidth: dockPx,
    detailWidth: pushedDetailPx,
    railWidth,
  });
  const asideStyle: PanelVars = {
    width: asideWidth,
    [DRAWER_PANEL_VARS.dock]: `${layout.dock.width}px`,
    [DRAWER_PANEL_VARS.detail]: `${layout.detail.width}px`,
  };
  return {
    mode,
    isOverlay,
    dockPanel,
    detailPanel,
    isDockShown,
    isDetailShown,
    isDetailOverPage,
    isAnyExiting,
    isFloating,
    isDetailFloating,
    isDetailOver,
    detailPx,
    asideWidth,
    asideStyle,
  };
};
