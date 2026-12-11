import type { ReactNode } from 'react';
import { AppShell } from '@goodboy/ui';
import type { FooterTarget } from '../../../hooks/useAppOverlays/overlayState';
import { useSceneToolbar } from './useSceneToolbar';
import { ShellLeft } from '../../ShellLeft';
import type { ColumnPlace } from '../../../../shared/navigation/columnPlace';
import { ToastProvider } from '../../../../shared/components/Toast';
import { useAppStore } from '../../../../store';
import { shellArrangement } from '../../../shellArrangement';
import { sceneColumnPlace } from './sceneShell';
import { useSceneShell } from './useSceneShell';

const noop = () => undefined;

type StudioFrameProps = {
  readonly target: FooterTarget;
  readonly main: ReactNode;
  readonly columnPlace?: ColumnPlace;
};

export const StudioFrame = ({ target, main, columnPlace }: StudioFrameProps) => {
  const toolbar = useSceneToolbar();
  const workspaceId = useAppStore((state) => state.currentWorkspaceId);
  const isSettingsOpen = useAppStore((state) => state.appStudio?.kind === 'settings');
  const arrangement = shellArrangement({ hasWorkspace: true });
  const shell = useSceneShell({});
  const place = columnPlace === undefined ? sceneColumnPlace({ target }) : columnPlace;

  return (
    <ToastProvider>
      <toolbar.SlotProvider value={toolbar.slot}>
        <AppShell
          topBar={toolbar.topBar}
          footer={toolbar.footer}
          leftRail={
            <ShellLeft
              arrangement={arrangement}
              workspaceId={workspaceId}
              actions={shell.actions}
              {...(isSettingsOpen ? {} : { placeOverride: place })}
            />
          }
          main={main}
          {...(isSettingsOpen && { studio: shell.studio })}
        />
      </toolbar.SlotProvider>
      {shell.layers}
    </ToastProvider>
  );
};
