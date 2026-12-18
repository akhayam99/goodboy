import { useState } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { NAMES } from '../../../../shared/utils/names';
import { actionIntentOf } from '../../../actions/actionIntentOf';

type Props = {
  readonly workspaceId: WorkspaceId;
};

const CLEAR_KEY = 'voice-turns-clear';

export const ClearConversation = ({ workspaceId }: Props) => {
  const [isAsking, setIsAsking] = useState(false);
  const { pendingKeys, run } = usePendingAction({ workspaceId });
  if (!isAsking) {
    return (
      <Button variant="quiet" size="sm" onClick={() => setIsAsking(true)}>
        {NAMES.clearConversation}
      </Button>
    );
  }
  return (
    <span
      role="group"
      aria-label={NAMES.clearConversation}
      data-testid="clear-conversation"
      className="flex min-w-0 items-center gap-tight"
    >
      <span className="min-w-0 truncate text-meta text-muted-foreground">
        Deletes every phrase of this workspace. It cannot be undone.
      </span>
      <Button
        variant="secondary"
        size="sm"
        intent={actionIntentOf({ verb: NAMES.clearConversation })}
        isBusy={pendingKeys.has(CLEAR_KEY)}
        onClick={() => {
          void run({
            key: CLEAR_KEY,
            failureTitle: "Couldn't clear the conversation",
            task: async () => {
              const isCleared = await useAppStore.getState().clearVoiceTurns({ workspaceId });
              if (isCleared) {
                setIsAsking(false);
              }
            },
          });
        }}
      >
        {NAMES.clearConversation}
      </Button>
      <Button variant="quiet" size="sm" onClick={() => setIsAsking(false)}>
        Keep
      </Button>
    </span>
  );
};
