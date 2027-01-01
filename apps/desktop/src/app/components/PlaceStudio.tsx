import type { WorkspaceId } from '@goodboy/types';
import { lazyNamed } from '../../shared/lib/lazyNamed';
import { useAppStore, type InboxStudioFocus } from '../../store';
import { primaryProjectRoot } from '../../features/workspace/primaryProjectRoot';
import type { PlaceStudioKind } from './placeStudioKind';

const InboxStudio = lazyNamed({
  load: () => import('../../features/inbox/components/InboxStudio'),
  pick: ({ InboxStudio }) => InboxStudio,
});
const ChatStudio = lazyNamed({
  load: () => import('../../features/workspace-chat/components/ChatStudio'),
  pick: ({ ChatStudio }) => ChatStudio,
});
const CalendarStudio = lazyNamed({
  load: () => import('../../features/calendar/components/CalendarStudio'),
  pick: ({ CalendarStudio }) => CalendarStudio,
});
const MailStudio = lazyNamed({
  load: () => import('../../features/mail/components/MailStudio'),
  pick: ({ MailStudio }) => MailStudio,
});
const TeamStudio = lazyNamed({
  load: () => import('../../features/team/components/TeamStudio'),
  pick: ({ TeamStudio }) => TeamStudio,
});

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly studio: PlaceStudioKind;
  readonly onInboxFocusChange: (focus: InboxStudioFocus) => void;
  readonly onClose: () => void;
};

export const PlaceStudio = ({ workspaceId, studio, onInboxFocusChange, onClose }: Props) => {
  const rootPath = useAppStore(
    (state) => primaryProjectRoot({ projects: state.projects, workspaceId }) ?? '',
  );
  switch (studio.kind) {
    case 'inbox':
      return (
        <InboxStudio
          workspaceId={workspaceId}
          rootPath={rootPath}
          initialProvider={studio.focus?.provider ?? null}
          initialKind={studio.focus?.kind ?? null}
          initialRecordKey={studio.focus?.recordKey ?? null}
          initialSessionId={studio.focus?.sessionId ?? null}
          onFocusChange={onInboxFocusChange}
          onClose={onClose}
        />
      );
    case 'chat':
      return <ChatStudio workspaceId={workspaceId} chatId={studio.chatId} onClose={onClose} />;
    case 'calendar':
      return <CalendarStudio workspaceId={workspaceId} onClose={onClose} />;
    case 'mail':
      return <MailStudio workspaceId={workspaceId} onClose={onClose} />;
    case 'team':
      return (
        <TeamStudio workspaceId={workspaceId} thread={studio.thread ?? null} onClose={onClose} />
      );
    default: {
      const unreachable: never = studio;
      return unreachable;
    }
  }
};
