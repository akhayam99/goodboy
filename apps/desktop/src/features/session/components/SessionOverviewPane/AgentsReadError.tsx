import { ErrorStrip } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';

type Props = {
  readonly sessionId: SessionId;
};

export const AgentsReadError = ({ sessionId }: Props) => {
  const agentsError = useAppStore((state) => state.sessionAgentsError[sessionId] ?? null);
  const openSessionAgents = useAppStore((state) => state.openSessionAgents);
  return (
    <ErrorStrip
      labels={["this session's agents"]}
      error={agentsError === null ? null : new Error(agentsError)}
      onRetry={() => void openSessionAgents({ sessionId })}
    />
  );
};
