import { UndoToastBridge } from './app/components/UndoToastBridge';
import { AnnouncementRegion } from './app/components/AnnouncementRegion';
import { NeedsYouAnnouncementBridge } from './app/components/NeedsYouAnnouncementBridge';
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { AppShell } from '@goodboy/ui';
import { AppBootSplash } from './app/components/BootSplash/AppBootSplash';
import { BootSplashExit } from './app/components/BootSplash/BootSplashExit';
import { MainRegion } from './app/components/MainRegion';
import { AppFooterBar } from './app/components/AppFooterBar';
import { AppTopBar } from './app/components/AppTopBar';
import { ToolbarSlotContext } from './app/components/AppFooterBar/FooterTools/toolbarSlotContext';
import { FolderGitWatch } from './features/workspace/components/FolderGitWatch';
import { useAppShortcuts } from './app/hooks/useAppShortcuts';
import { useAppOverlays } from './app/hooks/useAppOverlays';
import { ToastProvider } from './shared/components/Toast';
import { GithubDoorContext } from './shared/components/githubDoorContext';
import { githubDoor } from './features/connect/githubDoor';
import { ObjectMenuProvider } from './features/actions/components/ObjectMenuProvider';
import { MarkdownReferenceProvider } from './app/components/MarkdownReferences/MarkdownReferenceProvider';
import { ShellBridges } from './app/components/ShellBridges';
import { useHeaderPresence } from './features/calendar/chip/hooks/useHeaderPresence';
import { ScriptEndToastBridge } from './features/scripts/components/ScriptEndToastBridge';
import { NewSessionBridge } from './features/session/components/NewSessionBridge';
import { SessionArchiveBridge } from './features/session/components/SessionArchiveBridge';
import { SessionRefreshBridge } from './features/session/components/SessionRefreshBridge';
import { RowActionsCueBridge } from './app/components/RowActionsCueBridge';
import { ShellLeft } from './app/components/ShellLeft';
import { useSidebarHidden } from './app/hooks/useSidebarHidden';
import { useColumnActions } from './app/hooks/useColumnActions';
import { useGoToBoard } from './app/hooks/useGoToBoard';
import { useKeepAliveSessions } from './app/hooks/useKeepAliveSessions';
import { useWindowPresence } from './features/workspace/hooks/useWindowPresence';
import { useViewedOnReturn } from './app/hooks/useViewedOnReturn';
import { useWindowLayout } from './features/workspace/hooks/useWindowLayout';
import { primaryProjectRoot } from './features/workspace/primaryProjectRoot';
import { ReleaseNoticeBridge } from './features/changelog/components/ReleaseNoticeBridge';
import { openRunningScript } from './features/scripts/openRunningScript';
import { listenOrphansSwept } from './features/monitoring/listenOrphansSwept';
import { listenWindowFacts } from './app/listenWindowFacts';
import { startCompanionBridge } from './features/companion/startCompanionBridge';
import { startSessionReadsLater } from './features/session/background/startSessionReadsLater';
import { listenToolNeeds } from './features/connect/listenToolNeeds';
import { listenProjectMaterializeRequests } from './features/session/projectMaterializeBridge';
import { listenMountCommands } from './features/session/mountQueryBridge';
import { startWorktreeWriterBridge } from './features/session/resolve/worktreeWriterBridge';
import { startPrWriteBridge } from './features/review/prWriteBridge';
import { useHiddenWindowPause } from './shared/hooks/useHiddenWindowPause';
import { useProviderRefreshOnFocus } from './shared/hooks/useProviderRefreshOnFocus';
import { useProviderAvailabilityChecks } from './shared/hooks/useProviderAvailabilityChecks';
import { useProviderLimitsProbe } from './shared/hooks/useProviderLimitsProbe';
import { useBrowserWindowShortcuts } from './features/browser/hooks/useBrowserWindowShortcuts';
import { useKeepFullScreenOnEscape } from './shared/hooks/useKeepFullScreenOnEscape';
import { useTitlebarInset } from './shared/hooks/useTitlebarInset';
import { useUnhandledRejectionNotice } from './shared/hooks/useUnhandledRejectionNotice';
import { useArtifactMirror } from './features/artifacts/hooks/useArtifactMirror';
import { useSlackDraftCheck } from './features/integrations/slack/hooks/useSlackDraftCheck';
import { useMonitoringSignalRefresh } from './features/monitoring/hooks/useMonitoringSignalRefresh';
import { useAppStore, useCurrentSession, useCurrentWorkspace } from './store';
import { useGithubPolling } from './features/integrations/github/hooks/useGithubPolling';
import { useSessionFocusRecheck } from './features/session/hooks/useSessionFocusRecheck';
import { useSessionPinsSync } from './features/workspace/hooks/useSessionPinsSync';
import { useUpdaterPolling } from './features/updater/hooks/useUpdaterPolling';
import { useAsyncSubscription } from './app/hooks/useAsyncSubscription';
import { shellArrangement } from './app/shellArrangement';
import { DrawerHost } from './app/components/DrawerHost';
import { LazyHelpPanel } from './features/help/LazyHelpPanel';
import { useShellRight } from './app/hooks/useShellRight';
import { startLiveRunWatch } from './store/runtime/live-work/watchLiveRuns/startLiveRunWatch';
import { selectIsSessionDraftShown } from './store/slices/sessionDraft/selectIsSessionDraftShown';

const startAutoRuntimeLazily = async (): Promise<() => void> =>
  (await import('./store/runtime/auto/startAutoRuntime')).startAutoRuntime();

export const App = () => {
  const hydrate = useAppStore((s) => s.hydrate);
  const checkForUpdates = useAppStore((s) => s.checkForUpdates);
  const hydrated = useAppStore((s) => s.hydrated);
  const isShellShown = useAppStore((s) => s.isShellReady && s.bootPhase !== 'error');
  const shellRight = useShellRight({});
  const isHelpOpen = useAppStore((s) => s.isHelpOpen);
  const [isSplashGone, setIsSplashGone] = useState(false);
  const [toolbarElement, setToolbarElement] = useState<HTMLElement | null>(null);
  const toolbarSlot = useMemo(() => ({ element: toolbarElement }), [toolbarElement]);
  const { isHidden: isSidebarHidden } = useSidebarHidden();
  const removeSplash = useCallback(() => setIsSplashGone(true), []);
  const currentWorkspace = useCurrentWorkspace();
  const currentWorkspaceId = currentWorkspace?.id ?? null;
  const workspaceProjectRoot = useAppStore((s) =>
    currentWorkspaceId == null
      ? null
      : primaryProjectRoot({ projects: s.projects, workspaceId: currentWorkspaceId }),
  );
  const currentSession = useCurrentSession();
  const isDraftShown = useAppStore((s) => selectIsSessionDraftShown({ state: s }));
  const isWorkspaceLauncherBranch = currentWorkspace === null;
  const arrangement = shellArrangement({ hasWorkspace: currentWorkspace != null });
  const goToBoard = useGoToBoard();
  const {
    armDeleteConfirm,
    openChangelog,
    openChat,
    openInbox,
    openPalette,
    openSettings,
    openShortcutHelp,
    openNewChat,
    studio,
    layers,
  } = useAppOverlays({
    currentSession,
    currentWorkspace,
    workspaceProjectRoot,
    isWorkspaceLauncherBranch,
  });
  const columnActions = useColumnActions({
    openBoard: goToBoard,
    openInbox,
    openChat,
    openNewChat,
    openSettings,
    openChangelog,
  });

  useEffect(() => {
    void hydrate();
    if (import.meta.env.PROD) {
      void checkForUpdates();
    }
  }, [hydrate, checkForUpdates]);

  useGithubPolling();
  useSessionFocusRecheck();
  useSessionPinsSync();
  useHiddenWindowPause();
  useProviderRefreshOnFocus();
  useProviderLimitsProbe();
  useProviderAvailabilityChecks();
  useUpdaterPolling();
  useWindowPresence();
  useViewedOnReturn();
  useWindowLayout();
  useBrowserWindowShortcuts();
  useArtifactMirror({ isReady: hydrated });
  useSlackDraftCheck({ isReady: hydrated });
  useMonitoringSignalRefresh({ isReady: hydrated });
  useTitlebarInset();
  useKeepFullScreenOnEscape();
  useUnhandledRejectionNotice();
  useHeaderPresence({ isShown: isShellShown && !isWorkspaceLauncherBranch });
  useAsyncSubscription({ start: startCompanionBridge });
  useAsyncSubscription({ start: startSessionReadsLater });
  useAsyncSubscription({ start: listenOrphansSwept });
  useAsyncSubscription({ start: listenWindowFacts });
  useAsyncSubscription({ start: listenProjectMaterializeRequests });
  useAsyncSubscription({ start: listenToolNeeds });
  useAsyncSubscription({ start: listenMountCommands });
  useAsyncSubscription({ start: startAutoRuntimeLazily });
  useAsyncSubscription({ start: startLiveRunWatch });
  useAsyncSubscription({ start: startWorktreeWriterBridge });
  useAsyncSubscription({ start: startPrWriteBridge });

  useAppShortcuts({
    armDeleteConfirm,
    openPalette,
    openSettings,
    openNewChat,
    openShortcutHelp,
  });

  const keepAlive = useKeepAliveSessions({
    workspaceId: currentWorkspaceId,
    currentSessionId: currentSession?.id ?? null,
  });

  if (!isShellShown) {
    return <AppBootSplash />;
  }

  const splashExit = isSplashGone ? null : <BootSplashExit onDone={removeSplash} />;

  if (isWorkspaceLauncherBranch) {
    return (
      <ToastProvider>
        <UndoToastBridge />
        <AnnouncementRegion />
        <NeedsYouAnnouncementBridge />
        <GithubDoorContext.Provider value={githubDoor}>
          <ObjectMenuProvider>
            <MarkdownReferenceProvider>
              <ShellBridges />
              <Fragment key="layers">{layers}</Fragment>
            </MarkdownReferenceProvider>
          </ObjectMenuProvider>
        </GithubDoorContext.Provider>
        {splashExit}
      </ToastProvider>
    );
  }

  return (
    <ToastProvider>
      <UndoToastBridge />
      <AnnouncementRegion />
      <NeedsYouAnnouncementBridge />
      <GithubDoorContext.Provider value={githubDoor}>
        <ObjectMenuProvider>
          <MarkdownReferenceProvider>
            <ShellBridges />
            <ScriptEndToastBridge />
            <NewSessionBridge />
            <SessionArchiveBridge />
            <SessionRefreshBridge />
            <RowActionsCueBridge />
            <FolderGitWatch workspaceId={currentWorkspace.id} />
            <ReleaseNoticeBridge onOpenChangelog={openChangelog} />
            <ToolbarSlotContext.Provider value={toolbarSlot}>
              <AppShell
                topBar={<AppTopBar onOpenScript={(run) => void openRunningScript({ run })} />}
                footer={<AppFooterBar onToolbarSlot={setToolbarElement} />}
                leftRail={
                  isSidebarHidden ? null : (
                    <ShellLeft
                      arrangement={arrangement}
                      workspaceId={currentWorkspaceId}
                      actions={columnActions}
                    />
                  )
                }
                drawer={shellRight.isDrawerMounted ? <DrawerHost slot="dock" /> : null}
                stageTool={<DrawerHost slot="dock" />}
                drawerSizing={shellRight.dockSizing}
                dockGrid={shellRight.dockGrid}
                detail={shellRight.isDetailMounted ? <DrawerHost slot="detail" /> : null}
                {...shellRight.detailFrame}
                drawerPlacement={shellRight.placement}
                pageMinWidth={shellRight.pageMinWidth}
                isDrawerParked={shellRight.isDrawerParked}
                isDetailParked={shellRight.isDetailParked}
                rightRail={shellRight.rightRail}
                help={isHelpOpen ? <LazyHelpPanel /> : null}
                main={
                  <MainRegion
                    workspaceId={currentWorkspace.id}
                    currentSession={currentSession}
                    isDraftShown={isDraftShown}
                    renderedIds={keepAlive.renderedIds}
                    activeId={keepAlive.activeId}
                  />
                }
                studio={studio}
                isDockInStudio={shellRight.isDockInStudio}
              />
            </ToolbarSlotContext.Provider>
            <Fragment key="layers">{layers}</Fragment>
          </MarkdownReferenceProvider>
        </ObjectMenuProvider>
      </GithubDoorContext.Provider>
      {splashExit}
    </ToastProvider>
  );
};
