import type { useAppOverlays } from '../../../../hooks/useAppOverlays';
import { toggleBrowserDock } from '../../../../../features/browser/toggleBrowserDock';
import { loadBundledReleases } from '../../../../../features/changelog/loadBundledReleases';
import { openMonitoringPane } from '../../../../../features/monitoring/openMonitoringPane';
import { toggleTerminalDock } from '../../../../../features/terminal/toggleTerminalDock';
import { openWorkspacePage } from '../../../../../features/workspace/openWorkspacePage';
import { openDestination } from '../../../../../shared/navigation/openDestination';
import { dispatchWindowEvent } from '../../../../../shared/lib/dispatchWindowEvent';
import { useAppStore } from '../../../../../store';
import { installIphoneIpc } from '../surfaces/settings-tree/settingsTree/installIphoneIpc';
import { openPairDevice } from '../../../../../features/companion/openPairDevice';

type Openers = ReturnType<typeof useAppOverlays>;

type TriggerParams = {
  readonly view: string;
  readonly openers: Openers;
};

export const triggerFrameView = ({ view, openers }: TriggerParams): void => {
  switch (view) {
    case 'settings':
      openers.openSettings();
      return;
    case 'settings-workspace':
      openWorkspacePage();
      return;
    case 'settings-providers':
    case 'settings-tools':
      openers.openConnections();
      return;
    case 'shortcuts':
      openers.openShortcutHelp();
      return;
    case 'workflows':
      openWorkspacePage({ section: 'workflows' });
      return;
    case 'inbox':
      openers.openInbox();
      return;
    case 'chat':
      openers.openChat();
      return;
    case 'terminal':
      toggleTerminalDock({ isToggle: false });
      return;
    case 'browser':
      toggleBrowserDock({ isToggle: false });
      return;
    case 'monitoring':
      openMonitoringPane();
      return;
    case 'spend':
      useAppStore.getState().navigate({ studio: { kind: 'impact', scope: { kind: 'spend' } } });
      return;
    case 'impact':
      openDestination({ id: 'impact' });
      return;
    case 'changelog':
      void loadBundledReleases().then((changelogReleases) =>
        useAppStore.setState({ changelogReleases }),
      );
      openers.openChangelog();
      return;
    case 'guide':
      useAppStore.getState().navigate({ studio: { kind: 'guide' } });
      return;
    case 'report':
      dispatchWindowEvent({ name: 'goodboy:open-report-sheet' });
      return;
    case 'add-workspace':
      openers.openAddWorkspace();
      return;
    case 'pair':
      installIphoneIpc({ moment: 'paired' });
      openPairDevice();
      return;
    case 'palette':
      openers.openPalette();
      return;
    case 'palette-session':
      useAppStore.setState({ selectedAgentId: {} });
      openers.openPalette();
      return;
    case 'stack':
      openWorkspacePage({ section: 'workflows' });
      window.setTimeout(() => openers.openShortcutHelp(), 50);
      return;
    default:
      return;
  }
};
