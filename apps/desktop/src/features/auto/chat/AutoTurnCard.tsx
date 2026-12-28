import { useState, type ReactNode } from 'react';
import type { AutoDelegation } from '@goodboy/db';
import type { Agent, SessionId } from '@goodboy/types';
import type { InsertionLeadLine } from '../../../shared/types/transcriptInsertion';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { agentRowsOf } from './agentRowsOf';
import { agentsCardProgressOf } from './agentsCardProgressOf';
import { AgentsGroup } from './AgentsGroup';
import { autoCardHeadOf } from './autoCardHeadOf';
import { groupDetailOf } from './groupDetailOf';
import { groupFactsOf } from './groupFactsOf';
import { groupTriesOf } from './groupTriesOf';
import { useAgentsTime } from './hooks/useAgentsTime';
import { useAskingAgentIds } from '../../../shared/hooks/useAskingAgentIds';
import { isGroupFoldableOf } from './isGroupFoldableOf';
import { leadCard } from './leadCard';
import { leadRunsOf } from './leadRunsOf';
import { publishRowsOf } from './publishRowsOf';

type Props = {
  readonly sessionId: SessionId;
  readonly view: AutoTreeView;
  readonly delegations: ReadonlyArray<AutoDelegation>;
  readonly agents: ReadonlyArray<Agent>;
  readonly isLatest?: boolean;
  readonly leadLines?: ReadonlyArray<InsertionLeadLine>;
  readonly children: ReactNode;
};

const NO_LEAD_LINES: ReadonlyArray<InsertionLeadLine> = [];

export const AutoTurnCard = ({
  sessionId,
  view,
  delegations,
  agents,
  isLatest = true,
  leadLines = NO_LEAD_LINES,
  children,
}: Props) => {
  const { claimedIds } = groupTriesOf({ delegations, all: view.delegations });
  const rows = agentRowsOf({ view, delegations, agents }).filter(
    (row) => !claimedIds.has(row.delegation.id),
  );
  const states = rows.map((row) => row.state);
  const { name, past } = autoCardHeadOf({ delegations });
  const hasHead = rows.length > 1;
  const facts = groupFactsOf({
    delegations: rows.map((row) => row.delegation),
    all: view.delegations,
    hasHead,
  });
  const agentIds = rows.map((row) => row.card.childAgentId);
  const time = useAgentsTime({ agentIds });
  const isAsking = useAskingAgentIds({ sessionId, agentIds }).length > 0;
  const [returnCard] = useState(() => leadCard.read({}));
  const isStopped = states.every((state) => state === 'stopped');
  return (
    <AgentsGroup
      label={name}
      head={
        hasHead
          ? { name, where: facts.where, counts: agentsCardProgressOf({ states }) ?? '' }
          : null
      }
      past={isStopped ? `${name} stopped` : past}
      detail={groupDetailOf({ roleLabels: rows.map((row) => row.card.roleLabel), states, time })}
      isStopped={isStopped}
      isFoldable={isGroupFoldableOf({
        states,
        publishRows: publishRowsOf({ delegations }),
        isAsking,
      })}
      isOpenAtStart={
        isLatest || delegations.some((delegation) => delegation.childAgentId === returnCard)
      }
      leadLines={leadLines}
      dataAttributes={{ 'data-lead-runs': leadRunsOf({ delegations }) }}
    >
      {children}
    </AgentsGroup>
  );
};
