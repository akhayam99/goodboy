import type { ReactNode } from 'react';
import { lazyNamed } from '../../../shared/lib/lazyNamed';
import type { RenderStudioParams } from './studioParams';

const SettingsStudio = lazyNamed({
  load: () => import('../../../features/settings/components/SettingsStudio'),
  pick: ({ SettingsStudio }) => SettingsStudio,
});
const HelpStudio = lazyNamed({
  load: () => import('../HelpStudio'),
  pick: ({ HelpStudio }) => HelpStudio,
});
const WorkspaceLinkStudio = lazyNamed({
  load: () => import('../../../features/workspace/components/WorkspaceLinkStudio'),
  pick: ({ WorkspaceLinkStudio }) => WorkspaceLinkStudio,
});
const WorkflowStudio = lazyNamed({
  load: () => import('../../../features/workflows/components/WorkflowStudio'),
  pick: ({ WorkflowStudio }) => WorkflowStudio,
});
const InboxStudio = lazyNamed({
  load: () => import('../../../features/inbox/components/InboxStudio'),
  pick: ({ InboxStudio }) => InboxStudio,
});
const ImpactStudio = lazyNamed({
  load: () => import('../../../features/impact/components/ImpactStudio'),
  pick: ({ ImpactStudio }) => ImpactStudio,
});
const NotificationsStudio = lazyNamed({
  load: () => import('../../../features/notifications/components/NotificationsStudio'),
  pick: ({ NotificationsStudio }) => NotificationsStudio,
});
const ChatStudio = lazyNamed({
  load: () => import('../../../features/workspace-chat/components/ChatStudio'),
  pick: ({ ChatStudio }) => ChatStudio,
});
const TerminalStudio = lazyNamed({
  load: () => import('../../../features/terminal/components/TerminalStudio'),
  pick: ({ TerminalStudio }) => TerminalStudio,
});
const BrowserStudio = lazyNamed({
  load: () => import('../../../features/browser/components/BrowserStudio'),
  pick: ({ BrowserStudio }) => BrowserStudio,
});
const ConnectionsStudio = lazyNamed({
  load: () => import('../../../features/connections/components/ConnectionsStudio'),
  pick: ({ ConnectionsStudio }) => ConnectionsStudio,
});
const CalendarStudio = lazyNamed({
  load: () => import('../../../features/calendar/components/CalendarStudio'),
  pick: ({ CalendarStudio }) => CalendarStudio,
});
const YourListStudio = lazyNamed({
  load: () => import('../../../features/capture/components/YourListStudio'),
  pick: ({ YourListStudio }) => YourListStudio,
});
const MeetingsStudio = lazyNamed({
  load: () => import('../../../features/meetings/components/MeetingsStudio'),
  pick: ({ MeetingsStudio }) => MeetingsStudio,
});
const MonitoringStudio = lazyNamed({
  load: () => import('../../../features/monitoring/components/MonitoringStudio'),
  pick: ({ MonitoringStudio }) => MonitoringStudio,
});

export const renderStudio = ({
  overlay,
  close,
  onSettingsScopeChange,
  onInboxFocusChange,
  onImpactScopeChange,
  onOpenChangelogScreen,
  currentWorkspace,
  workspaceProjectRoot,
  railPlacement,
}: RenderStudioParams): ReactNode => {
  switch (overlay.kind) {
    case 'settings':
      return (
        <SettingsStudio
          currentWorkspace={currentWorkspace}
          focus={overlay.focus}
          onScopeChange={onSettingsScopeChange}
          onClose={close}
          railPlacement={railPlacement}
        />
      );
    case 'guide':
      return <HelpStudio tab="guide" onClose={close} onOpenScreen={onOpenChangelogScreen} />;
    case 'addWorkspace':
      return <WorkspaceLinkStudio onClose={close} />;
    case 'workflow':
      return currentWorkspace === null ? null : (
        <WorkflowStudio workspaceId={currentWorkspace.id} onClose={close} />
      );
    case 'inbox':
      return currentWorkspace === null ? null : (
        <InboxStudio
          workspaceId={currentWorkspace.id}
          rootPath={workspaceProjectRoot ?? ''}
          initialProvider={overlay.focus?.provider ?? null}
          initialKind={overlay.focus?.kind ?? null}
          initialRecordKey={overlay.focus?.recordKey ?? null}
          initialSessionId={overlay.focus?.sessionId ?? null}
          onFocusChange={onInboxFocusChange}
          onClose={close}
        />
      );
    case 'impact':
      return currentWorkspace === null ? null : (
        <ImpactStudio
          workspaceId={currentWorkspace.id}
          initialScope={overlay.scope ?? undefined}
          onScopeChange={onImpactScopeChange}
          onClose={close}
        />
      );
    case 'changelog':
      return <HelpStudio tab="whatsNew" onClose={close} onOpenScreen={onOpenChangelogScreen} />;
    case 'notifications':
      return currentWorkspace === null ? null : <NotificationsStudio onClose={close} />;
    case 'chat':
      return currentWorkspace === null ? null : (
        <ChatStudio workspaceId={currentWorkspace.id} chatId={overlay.chatId} onClose={close} />
      );
    case 'terminal':
      return currentWorkspace === null ? null : (
        <TerminalStudio
          workspaceId={currentWorkspace.id}
          terminalId={overlay.terminalId}
          sessionId={overlay.sessionId}
          worktree={overlay.worktree ?? null}
          onClose={close}
        />
      );
    case 'browser':
      return currentWorkspace === null ? null : (
        <BrowserStudio sessionId={overlay.sessionId} tabId={overlay.tabId} onClose={close} />
      );
    case 'calendar':
      return currentWorkspace === null ? null : (
        <CalendarStudio workspaceId={currentWorkspace.id} onClose={close} />
      );
    case 'yourList':
      return currentWorkspace === null ? null : (
        <YourListStudio workspaceId={currentWorkspace.id} onClose={close} />
      );
    case 'calendarMeeting':
      return <MeetingsStudio onClose={close} />;
    case 'connections':
      return (
        <ConnectionsStudio
          currentWorkspace={currentWorkspace}
          focus={overlay.focus ?? null}
          onClose={close}
        />
      );
    case 'monitoring':
      return currentWorkspace === null ? null : <MonitoringStudio onClose={close} />;
    default: {
      const unreachable: never = overlay;
      return unreachable;
    }
  }
};
