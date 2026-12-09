import { AnchoredPopover, Button, StateDot, cn, useDropdown } from '@goodboy/ui';
import type { AgentId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import { LeadAgentsRows } from '../LeadAgentsRows';
import { leadAgentGroupsOf } from '../leadAgentGroupsOf';
import { useLeadAgents } from '../useLeadAgents';

type Props = {
  readonly sessionId: SessionId;
  readonly rootAgentId: AgentId;
};

const PREVIEW_ROWS = 6;

export const LeadAgentsChip = ({ sessionId, rootAgentId }: Props) => {
  const dropdown = useDropdown({ expectedHeight: 320, expectedWidth: 384, width: 'w-96' });
  const openDrawer = useAppStore((state) => state.openDrawer);
  const agents = useLeadAgents({ sessionId, rootAgentId });
  const groups = leadAgentGroupsOf({ agents });
  const preview = [...groups.active, ...groups.finished].slice(0, PREVIEW_ROWS);
  const isWorking = groups.active.length > 0;

  const showAll = () => {
    dropdown.close();
    openDrawer({ kind: 'lead-agents', sessionId, payload: { rootAgentId } });
  };

  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel="Agents of this run"
      anchorClassName="inline-flex min-w-0"
      className="flex flex-col gap-default p-default"
      trigger={
        <Button
          size="xs"
          variant="setting"
          aria-haspopup="dialog"
          aria-expanded={dropdown.open}
          aria-label={`Agents ${agents.length}`}
          onClick={dropdown.toggle}
          className={cn(dropdown.open && 'border-border bg-selected')}
        >
          {isWorking ? <StateDot state="running" label="Working" isLive /> : null}
          <span className="text-meta text-foreground">Agents</span>
          <span data-agents-count="" className="tabular-nums text-meta text-muted-foreground">
            {agents.length}
          </span>
        </Button>
      }
    >
      {agents.length === 0 ? (
        <p className="text-meta text-muted-foreground">No agents for now.</p>
      ) : (
        <LeadAgentsRows
          sessionId={sessionId}
          agents={preview}
          isGrouped={false}
          onOpen={dropdown.close}
        />
      )}
      {agents.length === 0 ? null : (
        <Button variant="quiet" size="xs" className="self-start" onClick={showAll}>
          Show all agents
        </Button>
      )}
    </AnchoredPopover>
  );
};
