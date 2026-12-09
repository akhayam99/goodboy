import { useMemo, useState } from 'react';
import { Disclosure, ListGrid } from '@goodboy/ui';
import type { Agent, AgentId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { useNow } from '../../../../../shared/hooks/useNow';
import { descendantAgentsOf } from '../../../descendantAgentsOf';
import { LeadAgentRow } from './LeadAgentRow';
import { LEAD_AGENT_COLUMNS } from './leadAgentColumns';

type Props = {
  readonly sessionId: SessionId;
  readonly rootAgentId: AgentId;
};

const NO_AGENTS: ReadonlyArray<Agent> = [];

export const LeadAgents = ({ sessionId, rootAgentId }: Props) => {
  const agents = useAppStore((state) => state.sessionPhaseRuns[sessionId] ?? NO_AGENTS);
  const [isOpen, setIsOpen] = useState(true);
  const now = useNow(30_000);
  const children = useMemo(
    () => descendantAgentsOf({ agents, rootId: rootAgentId }),
    [agents, rootAgentId],
  );
  if (children.length === 0) {
    return null;
  }
  return (
    <section aria-label="Agents of this run" className="flex min-w-0 flex-col gap-tight">
      <Disclosure
        label={`Agents ${children.length}`}
        isOpen={isOpen}
        onToggle={() => setIsOpen((wasOpen) => !wasOpen)}
      >
        <ListGrid label="Agents" columns={LEAD_AGENT_COLUMNS}>
          {children.map((agent) => (
            <LeadAgentRow key={agent.id} sessionId={sessionId} agent={agent} now={now} />
          ))}
        </ListGrid>
      </Disclosure>
    </section>
  );
};
