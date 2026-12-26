import { useAppStore } from '../../../../../store';
import { voiceWorkspaceIdOf } from '../../../../../store/slices/voice/voiceWorkspaceIdOf';
import { VoiceRoutingPicker } from '../../VoiceRoutingPicker';

export const VoiceModelPicker = () => {
  const sessionId = useAppStore((state) => state.currentSessionId);
  const workspaceId = useAppStore((state) =>
    voiceWorkspaceIdOf({
      state,
      sessionId: state.currentSessionId,
      workspaceId: state.currentWorkspaceId,
    }),
  );
  return <VoiceRoutingPicker workspaceId={workspaceId} sessionId={sessionId} variant="pill" />;
};
