import { Suspense, lazy, useEffect, useState } from 'react';
import { AppShell } from '@goodboy/ui';
import { useSceneToolbar } from './useSceneToolbar';
import { DrawerHost } from '../../DrawerHost';
import { ShellDetail } from '../../ShellDetail';
import { ShellLeft } from '../../ShellLeft';
import { ToastProvider } from '../../../../shared/components/Toast';
import { StageBoard } from '../../../../features/workspace/components/StageBoard';
import { useAppStore, useCurrentSession, useSessions } from '../../../../store';
import { isDirectedScene } from '../../../../shared/utils/isDirectedScene';
import { WORKSPACE_ID, seedBoardScene } from './BoardScene';
import { sceneParam } from './audit/sceneParams';
import { SETTINGS_STORAGE_FOLDERS } from './audit/settingsSeed';
import { shellArrangement } from '../../../shellArrangement';
import { useSidebarHidden } from '../../../hooks/useSidebarHidden';
import { useShellRight } from '../../../hooks/useShellRight';
import { useSceneShell } from './useSceneShell';
import { studioOnlyNavigate } from './studioOnlyNavigate';
import { SceneMain } from './SceneMain';

const noop = () => undefined;

const BoardSessionView = lazy(() =>
  import('./BoardSessionView').then((module) => ({ default: module.BoardSessionView })),
);

const seedBoardChrome = (): void => {
  useAppStore.setState({
    notifications: [],
    notificationsLoading: false,
    notificationCounts: [],
    loadNotifications: async () => undefined,
    markNotificationsRead: async () => undefined,
    clearNotifications: async () => undefined,
    scriptRuns: {},
    projectScripts: {},
    ...(isDirectedScene() ? {} : { navigate: studioOnlyNavigate() }),
    ...(sceneParam({ key: 'storage' }) === 'reclaimable'
      ? { storageFolders: [...SETTINGS_STORAGE_FOLDERS] }
      : {}),
  });
};

type Props = {
  readonly afterSeed?: () => void;
  readonly isSessionOpen?: boolean;
};

export const BoardShellScene = ({ afterSeed = noop, isSessionOpen = false }: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    seedBoardScene();
    seedBoardChrome();
    afterSeed();
    setIsReady(true);
  }, [afterSeed]);

  if (!isReady) {
    return null;
  }

  return (
    <ToastProvider>
      <BoardShellSceneContent isSessionOpen={isSessionOpen} />
    </ToastProvider>
  );
};

type ContentProps = {
  readonly isSessionOpen: boolean;
};

const BoardShellSceneContent = ({ isSessionOpen }: ContentProps) => {
  const toolbar = useSceneToolbar();
  const sessions = useSessions();
  const current = useCurrentSession();
  const currentSession = isDirectedScene() || isSessionOpen ? current : null;
  const arrangement = shellArrangement({ hasWorkspace: true });
  const shell = useSceneShell({});
  const shellRight = useShellRight({});
  const { isHidden: isSidebarHidden } = useSidebarHidden();

  return (
    <>
      <toolbar.SlotProvider value={toolbar.slot}>
        <AppShell
          rightRail={shellRight.rightRail}
          drawer={shellRight.isDrawerMounted ? <DrawerHost slot="dock" /> : null}
          drawerSizing={shellRight.dockSizing}
          dockGrid={shellRight.dockGrid}
          detail={
            shellRight.isDetailShown ? (
              <ShellDetail>
                <DrawerHost slot="detail" />
              </ShellDetail>
            ) : null
          }
          {...shellRight.detailFrame}
          isDrawerParked={shellRight.isDrawerParked}
          isDetailParked={shellRight.isDetailParked}
          studio={shell.studio}
          topBar={toolbar.topBar}
          footer={toolbar.footer}
          leftRail={
            isSidebarHidden ? null : (
              <ShellLeft
                arrangement={arrangement}
                workspaceId={WORKSPACE_ID}
                actions={shell.actions}
                {...(shell.isStudioOpen || currentSession !== null
                  ? {}
                  : { placeOverride: 'board' as const })}
              />
            )
          }
          main={
            <SceneMain>
              {currentSession === null ? (
                <StageBoard workspaceId={WORKSPACE_ID} sessions={sessions} />
              ) : (
                <Suspense fallback={null}>
                  <BoardSessionView session={currentSession} />
                </Suspense>
              )}
            </SceneMain>
          }
        />
      </toolbar.SlotProvider>
      {shell.layers}
    </>
  );
};
