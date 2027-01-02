import type { ReactNode } from 'react';
import { lazyNamed } from '../../../shared/lib/lazyNamed';
import { PlaceStudio } from '../PlaceStudio';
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
const ImpactStudio = lazyNamed({
  load: () => import('../../../features/impact/components/ImpactStudio'),
  pick: ({ ImpactStudio }) => ImpactStudio,
});
const NotificationsStudio = lazyNamed({
  load: () => import('../../../features/notifications/components/NotificationsStudio'),
  pick: ({ NotificationsStudio }) => NotificationsStudio,
});
const ConnectionsStudio = lazyNamed({
  load: () => import('../../../features/connections/components/ConnectionsStudio'),
  pick: ({ ConnectionsStudio }) => ConnectionsStudio,
});
const WorkspacePage = lazyNamed({
  load: () => import('../WorkspacePage'),
  pick: ({ WorkspacePage }) => WorkspacePage,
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
    case 'inbox':
    case 'chat':
    case 'mail':
    case 'team':
    case 'calendar':
      return currentWorkspace === null ? null : (
        <PlaceStudio
          workspaceId={currentWorkspace.id}
          studio={overlay}
          onInboxFocusChange={onInboxFocusChange}
          onClose={close}
        />
      );
    case 'workspace':
      return currentWorkspace === null ? null : (
        <WorkspacePage
          workspace={currentWorkspace}
          tab={overlay.tab}
          section={overlay.section ?? null}
          row={overlay.row ?? null}
          flow={overlay.flow ?? null}
          onClose={close}
        />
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
