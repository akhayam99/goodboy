import { Button } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { agentPlace, useAppStore } from '../../../../store';
import { NeedsYouTile } from '../MoveCard/NeedsYouTile';
import type { LeadWait } from './leadWaitsOf';

type Props = {
  readonly sessionId: SessionId;
  readonly wait: LeadWait;
  readonly isPrimary: boolean;
};

export const NeedsYouLead = ({ sessionId, wait, isPrimary }: Props) => {
  const navigate = useAppStore((state) => state.navigate);
  return (
    <NeedsYouTile
      moveId={wait.id}
      sentKey={null}
      isPrimary={isPrimary}
      title={wait.title}
      meta={wait.meta}
      actions={
        <Button
          size="sm"
          variant={isPrimary ? 'primary' : 'quiet'}
          isFlush={!isPrimary}
          data-move-verb=""
          className="shrink-0"
          onClick={() => navigate({ to: agentPlace({ sessionId, agentId: wait.rootAgentId }) })}
        >
          Open the Lead
        </Button>
      }
      below={null}
    />
  );
};
