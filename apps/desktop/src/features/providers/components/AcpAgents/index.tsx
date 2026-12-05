import { useState } from 'react';
import { Button, EmptyLine, SectionHeader } from '@goodboy/ui';
import { Plus } from '@goodboy/ui/icons';
import { useAppStore } from '../../../../store';
import { AcpAgentRow } from './AcpAgentRow';
import { AddAcpAgentForm } from './AddAcpAgentForm';

export const AcpAgents = () => {
  const agents = useAppStore((state) => state.acpAgents);
  const isLoaded = useAppStore((state) => state.isAcpAgentsLoaded);
  const [isAdding, setIsAdding] = useState(false);

  return (
    <section aria-label="Agents you run" className="flex flex-col gap-3">
      <SectionHeader
        label="Agents you run"
        headingLevel={2}
        meta={
          <span className="text-meta text-faint-foreground">
            Any agent that speaks the Agent Client Protocol: its command, arguments and name.
          </span>
        }
        action={
          isAdding ? null : (
            <Button size="sm" variant="quiet" onClick={() => setIsAdding(true)}>
              <Plus aria-hidden />
              Add an agent
            </Button>
          )
        }
      />
      {agents.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {agents.map((agent) => (
            <AcpAgentRow key={agent.id} agent={agent} />
          ))}
        </ul>
      ) : null}
      {isLoaded && agents.length === 0 && !isAdding ? (
        <EmptyLine>No agent of your own yet</EmptyLine>
      ) : null}
      {isAdding ? <AddAcpAgentForm onDone={() => setIsAdding(false)} /> : null}
    </section>
  );
};
