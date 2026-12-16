import { useCallback } from 'react';
import { innerColumnStore } from '@goodboy/ui';
import { useShortcut } from '../../../shared/keyboard/useShortcut';
import { useFindShortcut } from '../../../shared/hooks/useFindShortcut';
import { useShortcutOverrides } from '../../../shared/keyboard/overrides/useShortcutOverrides';
import { WORKSPACE_DIGIT_IDS } from '../../../shared/keyboard/registry';
import { workspacesByDigit } from '../../../features/workspace/recent';
import { useAppStore, useCurrentWorkspace, useWorkspaces, type LensKind } from '../../../store';
import { goToLens } from '../../../features/session/goToLens';
import { requestNewSession } from '../../../features/session/requestNewSession';
import { requestRunMenu } from '../../../features/terminal/runMenuRequest';
import { toggleTerminalDock } from '../../../features/terminal/toggleTerminalDock';
import type { OpenPaletteParams } from '../../../features/palette/paletteModeTypes';
import {
  openToolPane,
  type ToolPaneDestination,
} from '../../../features/session/panes/openToolPane';
import { useMouseHistoryButtons } from '../useMouseHistoryButtons';
import { useMenuCommands } from '../useMenuCommands';
import { useStageShortcuts } from '../useStageShortcuts';
import { usePlaceShortcuts } from '../usePlaceShortcuts';
import { usePageKeys } from '../../../features/browser/hooks/usePageKeys';
import { closeCurrentLevel } from '../../../shared/keyboard/closeCurrentLevel';
import { toggleMaximizeShellPanel } from '../../../shared/shellFocus/toggleMaximizeShellPanel';
import { closeSlot } from './closeSlot';
import { stepPanelFocus } from '../../../shared/shellFocus/stepPanelFocus';
import { goUp } from '../../../shared/keyboard/goUp';
import { useSessionNavigation } from '../useSessionNavigation';
import { dispatchWindowEvent } from '../../../shared/lib/dispatchWindowEvent';

type AppShortcutsParams = {
  readonly armDeleteConfirm: () => void;
  readonly openPalette: (params?: OpenPaletteParams) => void;
  readonly openSettings: () => void;
  readonly openNewChat: () => void;
  readonly openShortcutHelp: () => void;
};

type IndexParams = {
  readonly index: number;
};

type LensParams = {
  readonly kind: LensKind | null;
};

type PlaceParams = {
  readonly pane: ToolPaneDestination;
};

export const useAppShortcuts = ({
  armDeleteConfirm,
  openPalette,
  openSettings,
  openNewChat,
  openShortcutHelp,
}: AppShortcutsParams): void => {
  useShortcutOverrides();
  const workspaces = useWorkspaces();
  const currentWorkspace = useCurrentWorkspace();
  const openWorkspace = useAppStore((state) => state.openWorkspace);
  const openViewFind = useAppStore((state) => state.openViewFind);
  const back = useAppStore((state) => state.back);
  const forward = useAppStore((state) => state.forward);

  const selectWorkspaceByIndex = useCallback(
    ({ index }: IndexParams) => {
      const workspace = workspacesByDigit({
        workspaces,
        currentId: currentWorkspace?.id ?? null,
        limit: WORKSPACE_DIGIT_IDS.length,
      })[index];
      if (workspace === undefined) {
        return;
      }
      void openWorkspace({ id: workspace.id, title: workspace.name, onRunning: 'new-window' });
    },
    [workspaces, currentWorkspace, openWorkspace],
  );

  const navigateSession = useSessionNavigation();

  const openCurrentPlace = useCallback(({ pane }: PlaceParams) => {
    const sessionId = useAppStore.getState().currentSessionId;
    if (sessionId == null) {
      return;
    }
    openToolPane({ sessionId, pane });
  }, []);

  const goToCurrentLens = useCallback(({ kind }: LensParams) => {
    const state = useAppStore.getState();
    const sessionId = state.currentSessionId;
    if (sessionId == null) {
      return;
    }
    goToLens({ state, sessionId, kind });
  }, []);

  const openNewSession = useCallback(() => {
    if (currentWorkspace == null) {
      return;
    }
    requestNewSession();
  }, [currentWorkspace]);

  const openModelPicker = useCallback(() => {
    dispatchWindowEvent({ name: 'goodboy:open-model-picker' });
  }, []);

  const openEffortPicker = useCallback(() => {
    dispatchWindowEvent({ name: 'goodboy:open-effort-picker' });
  }, []);

  const openPermissionPicker = useCallback(() => {
    dispatchWindowEvent({ name: 'goodboy:open-permission-picker' });
  }, []);

  useShortcut('settings.open', openSettings);
  useShortcut('settings.shortcuts', openShortcutHelp);
  useShortcut('help.toggle', () => useAppStore.getState().toggleHelp());
  useShortcut('palette.open', () => openPalette());
  useFindShortcut({ onUnclaimed: openViewFind });
  useShortcut('search.open', () => openPalette({ mode: 'search' }));
  useShortcut('session.new', openNewSession);
  useShortcut('chat.new', openNewChat);
  useShortcut('workspace.switcher', () =>
    dispatchWindowEvent({ name: 'goodboy:open-workspace-switcher' }),
  );

  useShortcut('innerColumn.toggle', () => {
    innerColumnStore.toggleCurrent();
  });
  useShortcut('nav.back', back);
  useShortcut('nav.forward', forward);
  useShortcut('nav.up', () => goUp({}));
  useMouseHistoryButtons({ back, forward });
  useShortcut('workspace.1', () => selectWorkspaceByIndex({ index: 0 }));
  useShortcut('workspace.2', () => selectWorkspaceByIndex({ index: 1 }));
  useShortcut('workspace.3', () => selectWorkspaceByIndex({ index: 2 }));
  useShortcut('workspace.4', () => selectWorkspaceByIndex({ index: 3 }));
  useShortcut('workspace.5', () => selectWorkspaceByIndex({ index: 4 }));
  useShortcut('workspace.6', () => selectWorkspaceByIndex({ index: 5 }));
  useShortcut('workspace.7', () => selectWorkspaceByIndex({ index: 6 }));
  useShortcut('workspace.8', () => selectWorkspaceByIndex({ index: 7 }));
  useShortcut('workspace.9', () => selectWorkspaceByIndex({ index: 8 }));

  useShortcut('session.delete', armDeleteConfirm);
  useShortcut('session.model', openModelPicker);
  useShortcut('session.effort', openEffortPicker);
  useShortcut('session.permissions', openPermissionPicker);
  useShortcut('session.prev', () => navigateSession({ delta: -1 }));
  useShortcut('session.next', () => navigateSession({ delta: 1 }));
  useShortcut('terminal.run', () => requestRunMenu({}));
  useShortcut('terminal.studio', () =>
    toggleTerminalDock({ isToggle: true, shouldFocusFirst: true }),
  );
  useShortcut('panel.focusNext', () => stepPanelFocus({ step: 1 }));
  useShortcut('panel.focusPrevious', () => stepPanelFocus({ step: -1 }));
  useShortcut('app.close', () => closeCurrentLevel({}));
  useShortcut('slot.close', () => closeSlot({}));
  useShortcut('dock.maximize', () => toggleMaximizeShellPanel({}));
  usePlaceShortcuts({ openSettings });
  useStageShortcuts();
  useMenuCommands();
  usePageKeys();

  useShortcut('lens.overview', () => goToCurrentLens({ kind: null }));
  useShortcut('lens.context', () => goToCurrentLens({ kind: 'context' }));
  useShortcut('lens.workflows', () => goToCurrentLens({ kind: 'workflows' }));
  useShortcut('lens.review', () => goToCurrentLens({ kind: 'review' }));
  useShortcut('lens.files', () => goToCurrentLens({ kind: 'files' }));
  useShortcut('lens.explore', () => openCurrentPlace({ pane: 'explore' }));
  useShortcut('lens.plans', () => goToCurrentLens({ kind: 'plans' }));
  useShortcut('session.spawned', () => openCurrentPlace({ pane: 'spawned' }));
  useShortcut('lens.pr', () => goToCurrentLens({ kind: 'pr' }));
};
