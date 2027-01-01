import type { WorkspaceId } from '@goodboy/types';
import { lazyNamed } from '../../shared/lib/lazyNamed';
import type { PlaceStudioKind } from './placeStudioKind';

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
  readonly onClose: () => void;
};

export const PlaceStudio = ({ workspaceId, studio, onClose }: Props) => {
  switch (studio.kind) {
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
