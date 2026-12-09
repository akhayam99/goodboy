import { ListGrid, ListGridGroup } from '@goodboy/ui';
import type { Agent, SessionId } from '@goodboy/types';
import { useNow } from '../../../../../shared/hooks/useNow';
import { LeadAgentRow } from './LeadAgentRow';
import { LEAD_AGENT_COLUMNS } from './leadAgentColumns';
import { leadAgentGroupsOf } from './leadAgentGroupsOf';

type Props = {
  readonly sessionId: SessionId;
  readonly agents: ReadonlyArray<Agent>;
  readonly isGrouped: boolean;
  readonly onOpen?: () => void;
};

export const LeadAgentsRows = ({ sessionId, agents, isGrouped, onOpen }: Props) => {
  const now = useNow(30_000);
  const groups = leadAgentGroupsOf({ agents });
  const rows = new Map(
    agents.map((agent) => [
      agent.id,
      <LeadAgentRow key={agent.id} sessionId={sessionId} agent={agent} now={now} onOpen={onOpen} />,
    ]),
  );
  if (!isGrouped) {
    return (
      <ListGrid label="Agents" columns={LEAD_AGENT_COLUMNS}>
        {[...rows.values()]}
      </ListGrid>
    );
  }
  return (
    <ListGrid label="Agents" columns={LEAD_AGENT_COLUMNS} isGrouped>
      {groups.active.length === 0 ? null : (
        <ListGridGroup label="In progress" count={groups.active.length}>
          {groups.active.map((agent) => rows.get(agent.id))}
        </ListGridGroup>
      )}
      {groups.finished.length === 0 ? null : (
        <ListGridGroup label="Finished" count={groups.finished.length}>
          {groups.finished.map((agent) => rows.get(agent.id))}
        </ListGridGroup>
      )}
    </ListGrid>
  );
};
