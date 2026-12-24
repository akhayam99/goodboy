import { ICON_SIZE, StateDot } from '@goodboy/ui';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../store';
import { voiceModelOf } from '../../../store/slices/voice/voiceModelOf';
import { ProviderGlyph } from '../../../shared/components/RoutingPicker/ProviderGlyph';
import { modelLabel } from '../../chat/utils/chat-constants';

const THINKING = 'Thinking';

type Props = {
  readonly label: string | null;
};

export const AgentWorking = ({ label }: Props) => {
  const route = useAppStore(
    useShallow(
      (state) =>
        state.voiceWorkingBy ??
        voiceModelOf({
          state,
          sessionId: state.currentSessionId,
          workspaceId: state.currentWorkspaceId,
        }),
    ),
  );
  const name = modelLabel(route.model, route.providerId);
  const words = label === null ? THINKING : `Looking at ${label.toLowerCase()}`;
  return (
    <p
      role="status"
      data-assistant-working=""
      className="flex min-w-0 items-center gap-default text-meta text-faint-foreground"
    >
      <StateDot state="running" isLive label="Working" />
      <ProviderGlyph id={route.providerId} size={ICON_SIZE.row} />
      <span data-working-agent="" className="shrink-0">
        {name}
      </span>
      <span className="min-w-0 truncate">{words}</span>
    </p>
  );
};
