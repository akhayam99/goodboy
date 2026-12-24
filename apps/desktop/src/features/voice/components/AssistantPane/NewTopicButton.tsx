import { IconButton } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { useAppStore } from '../../../../store';
import { hasTopicOf } from '../../thread/hasTopicOf';
import { voiceWorkspaceOf } from '../../voiceWorkspaceOf';

export const NewTopicButton = () => {
  const workspaceId = useAppStore((state) => voiceWorkspaceOf({ state }));
  const hasTopic = useAppStore((state) =>
    hasTopicOf({ thread: state.voiceThread, workspaceId: voiceWorkspaceOf({ state }) }),
  );
  if (workspaceId === null || !hasTopic) {
    return null;
  }
  return (
    <IconButton
      icon={CONCEPT_ICONS.addComment}
      label="Start a new topic"
      variant="ghost"
      onClick={() => {
        void useAppStore.getState().startVoiceTopic({ workspaceId });
      }}
    />
  );
};
