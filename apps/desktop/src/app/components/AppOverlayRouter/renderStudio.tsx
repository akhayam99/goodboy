import type { ReactNode } from 'react';
import { lazyNamed } from '../../../shared/lib/lazyNamed';
import type { RenderStudioParams } from './studioParams';
import { renderWorkflowsPage } from './renderWorkflowsPage';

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
const ConnectionsStudio = lazyNamed({
  load: () => import('../../../features/connections/components/ConnectionsStudio'),
  pick: ({ ConnectionsStudio }) => ConnectionsStudio,
});
const CalendarStudio = lazyNamed({
  load: () => import('../../../features/calendar/components/CalendarStudio'),
  pick: ({ CalendarStudio }) => CalendarStudio,
});
const WorkspacePage = lazyNamed({
  load: () => import('../../../features/workspace/components/WorkspacePage'),
  pick: ({ WorkspacePage }) => WorkspacePage,
});
const VoiceStudio = lazyNamed({
  load: () => import('../../../features/voice/components/VoiceStudio'),
  pick: ({ VoiceStudio }) => VoiceStudio,
});
const YourListStudio = lazyNamed({
  load: () => import('../../../features/capture/components/YourListStudio'),
  pick: ({ YourListStudio }) => YourListStudio,
});
const MeetingsStudio = lazyNamed({
  load: () => import('../../../features/meetings/components/MeetingsStudio'),
  pick: ({ MeetingsStudio }) => MeetingsStudio,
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
          renderWorkflowsPage={renderWorkflowsPage}
          railPlacement={railPlacement}
        />
      );
    case 'guide':
      return <HelpStudio tab="guide" onClose={close} onOpenScreen={onOpenChangelogScreen} />;
    case 'addWorkspace':
      return <WorkspaceLinkStudio onClose={close} />;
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
    case 'calendar':
      return currentWorkspace === null ? null : (
        <CalendarStudio workspaceId={currentWorkspace.id} onClose={close} />
      );
    case 'workspace':
      return currentWorkspace === null ? null : (
        <WorkspacePage
          workspace={currentWorkspace}
          tab={overlay.tab}
          section={overlay.section ?? null}
          onClose={close}
        />
      );
    case 'voice':
      return <VoiceStudio onClose={close} />;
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
    default: {
      const unreachable: never = overlay;
      return unreachable;
    }
  }
};
