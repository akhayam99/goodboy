import type { ReactNode } from 'react';
import { AppShell } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { useSceneToolbar } from '../useSceneToolbar';
import { ShellLeft } from '../../../ShellLeft';
import { SessionFrame } from '../../../SessionRail/SessionFrame';
import { SessionWorkspace } from '../../../../../features/session/components/SessionWorkspace';
import { useShellRight } from '../../../../hooks/useShellRight';
import { DrawerHost } from '../../../DrawerHost';
import { ShellDetail } from '../../../ShellDetail';
import { shellArrangement } from '../../../../shellArrangement';
import { useSceneShell } from '../useSceneShell';
import { useAppStore } from '../../../../../store';
import { selectIsSessionDraftShown } from '../../../../../store/slices/sessionDraft/selectIsSessionDraftShown';
import { SceneMain } from '../SceneMain';

const noop = () => undefined;

type Props = {
  readonly session: Session;
  readonly main?: ReactNode;
  readonly hasRail?: boolean;
};

export const WorkspaceFrame = ({ session, main, hasRail = true }: Props) => {
  const toolbar = useSceneToolbar();
  const shellRight = useShellRight({});
  const arrangement = shellArrangement({ hasWorkspace: true });
  const shell = useSceneShell({});
  const isDraftShown = useAppStore((state) => selectIsSessionDraftShown({ state }));
  return (
    <>
      <toolbar.SlotProvider value={toolbar.slot}>
        <AppShell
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
          rightRail={shellRight.rightRail}
          studio={shell.studio}
          topBar={toolbar.topBar}
          footer={toolbar.footer}
          leftRail={
            <ShellLeft
              arrangement={arrangement}
              workspaceId={session.workspaceId}
              {...(!hasRail && { placeOverride: isDraftShown ? 'new' : 'board' })}
              actions={shell.actions}
            />
          }
          main={
            hasRail ? (
              <SceneMain>
                <SessionFrame session={session}>
                  {main ?? <SessionWorkspace session={session} />}
                </SessionFrame>
              </SceneMain>
            ) : (
              main
            )
          }
        />
      </toolbar.SlotProvider>
      {shell.layers}
    </>
  );
};
