import { useMemo, useState, type ReactNode } from 'react';
import type { AutoDelegation } from '@goodboy/db';
import type { Agent } from '@goodboy/types';
import { cn } from '@goodboy/ui';
import type { InsertionLeadLine, InsertionReply } from '../../../shared/types/transcriptInsertion';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { AgentsCardStrip } from './AgentsCardStrip';
import { AgentsCardInset } from './AgentsCardInset';
import { AgentsCardLinkContext, type AgentsCardLink } from './AgentsCardLinkContext';
import { agentRowsOf } from './agentRowsOf';
import { agentsCardProgressOf } from './agentsCardProgressOf';
import { AutoCardLead } from './AutoCardLead';
import { AutoCardReply } from './AutoCardReply';
import { autoCardHeadOf, type AutoCardHead } from './autoCardHeadOf';

type Props = {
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
  view,
  delegations,
  agents,
  replies = [],
  leadLines = [],
  children,
}: Props) => {
  const head = autoCardHeadOf({ delegations });
  const rows = agentRowsOf({ view, delegations, agents });
  const progress = agentsCardProgressOf({ states: rows.map((row) => row.state) });
  const [linkedId, setLinkedId] = useState<string | null>(null);
  const linkValue = useMemo(
    (): AgentsCardLink => ({ linkedId, link: ({ id }) => setLinkedId(id) }),
    [linkedId],
  );
  return (
    <AgentsCardLinkContext.Provider value={linkValue}>
      <div
        role="group"
        data-soft-card=""
        aria-label={head.name}
        className="flex min-w-0 flex-col gap-2 rounded-frame py-2 ring-1 ring-border-soft"
      >
        <AgentsCardInset className="flex min-h-6 items-center gap-2">
          <span className="text-ui text-foreground">{head.name}</span>
          <span className="min-w-0 truncate text-meta text-faint-foreground">{head.meta}</span>
          <span className="flex-1" />
          {progress === null ? null : (
            <span
              data-agents-progress=""
              className="shrink-0 text-meta tabular-nums text-faint-foreground"
            >
              {progress}
            </span>
          )}
          {head.isWordShown ? (
            <span className={cn('shrink-0 text-meta', wordClassOf({ head }))}>{head.word}</span>
          ) : null}
        </AgentsCardInset>
        <AgentsCardStrip
          segments={rows.map((row) => ({
            key: row.delegation.id,
            state: row.state,
            role: row.card.role,
            agentId: row.card.childAgentId,
            estimateKey: row.estimateKey,
          }))}
        />
        {replies.map((reply) => (
          <AutoCardReply key={reply.key} reply={reply} />
        ))}
        {leadLines.length === 0 ? null : <AutoCardLead lines={leadLines} />}
        {children}
      </div>
    </AgentsCardLinkContext.Provider>
  );
};
