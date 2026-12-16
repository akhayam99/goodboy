import { useEffect } from 'react';
import { Button } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { useNow } from '../../../shared/hooks/useNow';
import { usePendingAction } from '../../../shared/hooks/usePendingAction';
import { actionIntentOf } from '../../actions/actionIntentOf';
import { talkingAboutOf } from '../thread/talkingAboutOf';
import { voiceWorkspaceOf } from '../voiceWorkspaceOf';

const CLEAR_KEY = 'voice-topic-clear';

export const TalkingAbout = () => {
  const workspaceId = useAppStore((state) => voiceWorkspaceOf({ state }));
  const thread = useAppStore((state) => state.voiceThread);
  const loadedFor = thread?.workspaceId ?? null;
  const { pendingKeys, run } = usePendingAction({ workspaceId });
  const now = useNow(60_000);

  useEffect(() => {
    if (workspaceId === null || loadedFor === workspaceId) {
      return;
    }
    void useAppStore.getState().loadVoiceThread({ workspaceId });
  }, [workspaceId, loadedFor]);

  const labels = talkingAboutOf({ thread, workspaceId, now });
  if (labels === null || workspaceId === null) {
    return null;
  }
  return (
    <span
      data-voice-topic=""
      className="inline-flex min-w-0 items-center gap-tight text-meta text-muted-foreground"
    >
      <span className="min-w-0 truncate">Talking about: {labels}</span>
      <Button
        variant="quiet"
        size="sm"
        intent={actionIntentOf({ verb: 'New topic' })}
        aria-label="Start a new topic"
        isBusy={pendingKeys.has(CLEAR_KEY)}
        onClick={() =>
          void run({
            key: CLEAR_KEY,
            failureTitle: "Couldn't start a new topic",
            task: () => useAppStore.getState().startVoiceTopic({ workspaceId }),
          })
        }
      >
        New topic
      </Button>
    </span>
  );
};
