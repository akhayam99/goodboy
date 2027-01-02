import { useEffect, useMemo, type ReactNode } from 'react';
import { AppShell } from '@goodboy/ui';
import { useSceneToolbar } from '../useSceneToolbar';
import { KeepAliveWorkSurface } from '../../../KeepAliveWorkSurface';
import { ShellLeft } from '../../../ShellLeft';
import { SessionFrame } from '../../../SessionRail/SessionFrame';
import type { ColumnActions } from '../../../ShellLeft/columnDoors';
import { useAppOverlays } from '../../../../hooks/useAppOverlays';
import { useGoToBoard } from '../../../../hooks/useGoToBoard';
import { openHome } from '../../../../../shared/navigation/openHome';
import { shellArrangement } from '../../../../shellArrangement';
import { StageBoard } from '../../../../../features/workspace/components/StageBoard';
import { SessionDraftPane } from '../../../../../features/session/components/SessionDraftPane';
import {
  useAppStore,
  useCurrentSession,
  useCurrentWorkspace,
  useSessions,
} from '../../../../../store';
import { DrawerHost } from '../../../DrawerHost';
import { ShellDetail } from '../../../ShellDetail';
import { HelpPanel } from '../../../../../features/help/HelpPanel';
import { useShellRight } from '../../../../hooks/useShellRight';
import { usePageDetail } from '../../../../hooks/usePageDetail';
import { selectDrawerPlacement } from '../../../../../store/slices/drawer/selectDrawerPlacement';
import { triggerFrameView } from './frameViews';
import { useSceneShortcuts } from '../useSceneShortcuts';
import { openDestination } from '../../../../../shared/navigation/openDestination';
import { SceneMain } from '../SceneMain';
import { SceneMainRegion } from '../surfaces/stage-split/SceneMainRegion';

const noop = () => undefined;

type Props = {
  readonly view: string;
  readonly hasPane?: boolean;
  readonly hasDraft?: boolean;
  readonly hasGrid?: boolean;
  readonly center?: ReactNode;
};

export const AppFrame = ({
  view,
  hasPane = false,
  hasDraft = false,
  hasGrid = false,
  center,
}: Props) => {
  const toolbar = useSceneToolbar();
  const shellRight = useShellRight({});
  const hasPageDetail = usePageDetail() !== null;
  const detail = shellRight.isDetailShown ? (
    <ShellDetail>
      <DrawerHost slot="detail" />
    </ShellDetail>
  ) : null;
  const drawerPlacement = useAppStore(selectDrawerPlacement);
  const isHelpOpen = useAppStore((state) => state.isHelpOpen);
  const currentWorkspace = useCurrentWorkspace();
  const currentSession = useCurrentSession();
  const sessions = useSessions();
  const draftWorkspaceId = useAppStore((state) => state.openSessionDraftWorkspaceId);
  const isDraftShown =
    hasDraft && draftWorkspaceId !== null && draftWorkspaceId === currentWorkspace?.id;
  const goToBoard = useGoToBoard();
  const isLauncher = view === 'launcher' || currentWorkspace === null;
  const arrangement = shellArrangement({ hasWorkspace: currentWorkspace !== null });
  const overlays = useAppOverlays({
    currentSession,
    currentWorkspace,
    workspaceProjectRoot: '/mock/root',
    isWorkspaceLauncherBranch: isLauncher,
  });
  useSceneShortcuts({ openPalette: overlays.openPalette });
  const actions = useMemo<ColumnActions>(
    () => ({
      openHome,
      openBoard: goToBoard,
      openInbox: overlays.openInbox,
      openChat: overlays.openChat,
      openNewChat: overlays.openNewChat,
      openConnections: overlays.openConnections,
      openMail: () => openDestination({ id: 'mail' }),
      openTeam: () => openDestination({ id: 'team' }),
      openCalendar: () => openDestination({ id: 'calendar' }),
      openWorkspacePage: () => openDestination({ id: 'workspacePage' }),
      openSettings: overlays.openSettings,
      openChangelog: overlays.openChangelog,
    }),
    [goToBoard, overlays],
  );

  useEffect(() => {
    const id = window.setTimeout(() => triggerFrameView({ view, openers: overlays }), 30);
    return () => window.clearTimeout(id);
  }, []);

  if (isLauncher) {
    return <>{overlays.layers}</>;
  }

  const main =
    isDraftShown && draftWorkspaceId !== null ? (
      <SessionDraftPane workspaceId={draftWorkspaceId} />
    ) : currentSession !== null ? (
      <SessionFrame session={currentSession}>
        {center ?? <KeepAliveWorkSurface sessionId={currentSession.id} isActive />}
      </SessionFrame>
    ) : currentWorkspace !== null ? (
      <StageBoard workspaceId={currentWorkspace.id} sessions={sessions} />
    ) : null;

  return (
    <>
      <toolbar.SlotProvider value={toolbar.slot}>
        <AppShell
          topBar={toolbar.topBar}
          footer={toolbar.footer}
          leftRail={
            <ShellLeft
              arrangement={arrangement}
              workspaceId={currentWorkspace?.id ?? null}
              actions={actions}
            />
          }
          main={
            hasGrid ? (
              <SceneMainRegion />
            ) : (
              <SceneMain>
                <div className="relative h-full w-full">{main}</div>
              </SceneMain>
            )
          }
          studio={overlays.studio}
          rightRail={shellRight.rightRail}
          help={isHelpOpen ? <HelpPanel /> : null}
          {...(hasPageDetail && { detail, ...shellRight.detailFrame })}
          {...(hasPane && {
            drawer: shellRight.isDrawerMounted ? <DrawerHost slot="dock" /> : null,
            detail,
            isDrawerParked: shellRight.isDrawerParked,
            isDetailParked: shellRight.isDetailParked,
            drawerSizing: shellRight.dockSizing,
            dockGrid: shellRight.dockGrid,
            ...shellRight.detailFrame,
            drawerPlacement,
            stageTool: <DrawerHost slot="dock" />,
            pageMinWidth: shellRight.pageMinWidth,
          })}
        />
      </toolbar.SlotProvider>
      {overlays.layers}
    </>
  );
};
