import { useMemo, useState, type ReactNode } from 'react';
import type { AutoDelegation } from '@goodboy/db';
import type { Agent, SessionId } from '@goodboy/types';
import { cn } from '@goodboy/ui';
import type { InsertionLeadLine, InsertionReply } from '../../../shared/types/transcriptInsertion';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { isAutoLeadActiveOf } from '../isAutoLeadActiveOf';
import { AgentsCardFrame } from './AgentsCardFrame';
import { AgentsCardHeader } from './AgentsCardHeader';
import { AgentsCardLinkContext, type AgentsCardLink } from './AgentsCardLinkContext';
import { AgentsCardProviders } from './AgentsCardProviders';
import { agentRowsOf } from './agentRowsOf';
import { agentsCardProgressOf } from './agentsCardProgressOf';
import { AutoCardLead } from './AutoCardLead';
import { AutoCardReply } from './AutoCardReply';
import { autoCardHeadOf, type AutoCardHead } from './autoCardHeadOf';
import { leadRunsOf } from './leadRunsOf';
import { useAgentsTotal } from './hooks/useAgentsTotal';

type Props = {
  readonly sessionId: SessionId;
  readonly view: AutoTreeView;
  readonly delegations: ReadonlyArray<AutoDelegation>;
  readonly agents: ReadonlyArray<Agent>;
  readonly replies?: ReadonlyArray<InsertionReply>;
  readonly leadLines?: ReadonlyArray<InsertionLeadLine>;
  readonly children: ReactNode;
};

type WordParams = {
  readonly head: AutoCardHead;
};

const wordClassOf = ({ head }: WordParams): string => {
  if (head.word === 'Failed') {
    return 'text-danger';
  }
  if (head.word === 'Needs you') {
    return 'text-warning';
  }
  return head.isOpen ? 'text-foreground' : 'text-muted-foreground';
};

export const AutoTurnCard = ({
  sessionId,
  view,
  delegations,
  agents,
  replies = [],
  leadLines = [],
  children,
}: Props) => {
  const rows = agentRowsOf({ view, delegations, agents });
  const states = rows.map((row) => row.state);
  const head = autoCardHeadOf({
    delegations,
    states,
    isLeadActive: isAutoLeadActiveOf({ phase: view.tree.phase }),
  });
  const progress = agentsCardProgressOf({ states });
  const total = useAgentsTotal({
    sessionId,
    agentIds: rows.map((row) => row.card.childAgentId),
  });
  const [linkedId, setLinkedId] = useState<string | null>(null);
  const linkValue = useMemo(
    (): AgentsCardLink => ({ linkedId, link: ({ id }) => setLinkedId(id) }),
    [linkedId],
  );
  return (
    <AgentsCardLinkContext.Provider value={linkValue}>
      <AgentsCardFrame
        label={head.name}
        role="group"
        dataAttributes={{ 'data-lead-runs': leadRunsOf({ delegations }) }}
      >
        <AgentsCardHeader
          name={head.name}
          meta={head.meta}
          counts={progress ?? ''}
          total={total}
          providers={
            <AgentsCardProviders sessionId={sessionId} cards={rows.map((row) => row.card)} />
          }
          status={
            head.isWordShown ? (
              <span className={cn('shrink-0 text-meta', wordClassOf({ head }))}>{head.word}</span>
            ) : null
          }
        />
        {replies.map((reply) => (
          <AutoCardReply key={reply.key} reply={reply} />
        ))}
        {leadLines.length === 0 ? null : (
          <div className="min-w-0 p-tight">
            <AutoCardLead lines={leadLines} />
          </div>
        )}
        {children}
      </AgentsCardFrame>
    </AgentsCardLinkContext.Provider>
  );
};
