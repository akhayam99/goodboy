import type { AgentId, SessionId } from '@goodboy/types';
import { TruncatedText } from '@goodboy/ui';
import { ProviderGlyph } from '../../../../shared/components/RoutingPicker/ProviderGlyph';
import { useAgentRouting } from '../../../../shared/hooks/useAgentRouting';
import { useAppStore } from '../../../../store';
import { agentEmittingProvider } from '../../../../store/slices/workflowRouting/agentEmittingProvider';
import { modelLineOf } from '../../../providers/modelLine/modelLineOf';

type Props = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly name: string | null;
  readonly isModelShown?: boolean;
};

export const AgentWho = ({ sessionId, agentId, name, isModelShown = false }: Props) => {
  const agent = useAppStore(
    (state) => (state.sessionPhaseRuns[sessionId] ?? []).find((run) => run.id === agentId) ?? null,
  );
  const fallback = useAppStore((state) => agentEmittingProvider({ state, sessionId, agentId }));
  const routing = useAgentRouting({ agent });
  const line = modelLineOf({
    provider: routing?.provider ?? fallback,
    model: routing?.model ?? null,
    effort: null,
  });
  const provider = line?.provider ?? null;
  const text = isModelShown ? (line?.name ?? null) : name;
  return (
    <span
      data-agent-who=""
      className="flex min-w-0 items-center gap-1 text-meta text-muted-foreground"
    >
      {provider === null ? null : <ProviderGlyph id={provider} />}
      {text === null ? null : <TruncatedText className="min-w-0">{text}</TruncatedText>}
    </span>
  );
};
