import type { Agent, Session } from '@goodboy/types';
import { useObjectMenuTrigger } from '../../../actions/useObjectMenuTrigger';
import { useAppStore } from '../../../../store';
import { AGENT_KIND_META, classifyAgent } from '../../agent-kind';
import { AgentKindChip } from '../../../../shared/components/AgentKindChip';
import { agentHeadingOf } from './agentHeadingOf';
import { AgentTitle } from './AgentTitle';

type Props = {
  readonly session: Session;
  readonly agent: Agent;
  readonly brief: string | null;
  readonly isInline: boolean;
  readonly isWrapping?: boolean;
};

export const AgentPaneTitle = ({ session, agent, brief, isInline, isWrapping = false }: Props) => {
  const kindOverride = useAppStore((state) => state.agentKindOverride[agent.id] ?? null);
  const kind = classifyAgent({ agent, override: kindOverride });
  const isAutoRoot = kind === 'auto';
  const headerMenu = useObjectMenuTrigger({
    target: { kind: 'agent', sessionId: session.id, agentId: agent.id },
    anchorKey: `agent-header:${agent.id}`,
  });
  const heading = agentHeadingOf({ name: agent.name, kind, brief });
  const isChipShown = !isAutoRoot && heading !== brief && heading !== AGENT_KIND_META[kind].noun;
  return (
    <span
      className="flex min-w-0 items-center gap-2"
      onContextMenu={headerMenu.onContextMenu}
      onKeyDown={headerMenu.onKeyDown}
    >
      {isChipShown ? <AgentKindChip kind={kind} /> : null}
      {!isChipShown && isInline && !isAutoRoot ? (
        <AgentKindChip kind={kind} density="bare" />
      ) : null}
      <AgentTitle
        agent={agent}
        sessionId={session.id}
        brief={brief}
        isInline={isInline}
        isWrapping={isWrapping}
      />
    </span>
  );
};
