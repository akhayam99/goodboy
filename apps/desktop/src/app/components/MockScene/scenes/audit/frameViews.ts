import type { useAppOverlays } from '../../../../hooks/useAppOverlays';
import { openSettings } from '../../../../../features/settings/openSettings';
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
      openSettings({ scope: 'workspace' });
      return;
    case 'settings-providers':
    case 'settings-tools':
      openers.openConnections();
      return;
    case 'shortcuts':
      openers.openShortcutHelp();
      return;
    case 'workflows':
      openers.openWorkflows();
      return;
    case 'inbox':
      openers.openInbox();
      return;
    case 'chat':
      openers.openChat();
      return;
    case 'terminal':
      useAppStore.getState().navigate({
        studio: { kind: 'terminal', terminalId: null, sessionId: null },
      });
      return;
    case 'browser':
      useAppStore.getState().navigate({
        studio: {
          kind: 'browser',
          sessionId: useAppStore.getState().currentSessionId,
          tabId: null,
        },
      });
      return;
    case 'monitoring':
      openers.openMonitoring();
      return;
    case 'spend':
      useAppStore.getState().navigate({ studio: { kind: 'impact', scope: { kind: 'spend' } } });
      return;
    case 'impact':
      openers.openImpact();
      return;
    case 'changelog':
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
      openers.openWorkflows();
      window.setTimeout(() => openers.openShortcutHelp(), 50);
      return;
    default:
      return;
  }
};
