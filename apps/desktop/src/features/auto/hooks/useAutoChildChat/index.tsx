import { useMemo } from 'react';
import type { AutoDelegation } from '@goodboy/db';
import type { Agent, Session } from '@goodboy/types';
import { useTranscript } from '../../../../store';
import type { TranscriptInsertion } from '../../../../shared/types/transcriptInsertion';
import type { AutoTreeOfAgent } from '../../autoTreeOfAgent';
import { delegationCardOf } from '../../chat/delegationCardOf';
import { executedRoutingOf } from '../../executedRoutingOf';
import { isAutoDelegationReplaced } from '../../isAutoDelegationReplaced';
import { isAutoLeadActiveOf } from '../../isAutoLeadActiveOf';
import { useExecutedRoutingOf } from '../../useExecutedRoutingOf';
import { AutoChildBrief } from '../../child/AutoChildBrief';
import { AutoChildEnd } from '../../child/AutoChildEnd';
import { briefImagesOf } from '../../child/briefImagesOf';
import { childEndSlotOf } from '../../child/childEndSlotOf';
import { childGivenOf } from '../../child/childGivenOf';

type Params = {
  readonly session: Session;
  readonly agent: Agent;
  readonly tree: AutoTreeOfAgent | null;
};

export type AutoChildChat = Readonly<{
  insertions: ReadonlyArray<TranscriptInsertion> | undefined;
  composerPlaceholder: string | undefined;
  task: string | null;
}>;

const NO_DELEGATIONS: ReadonlyArray<AutoDelegation> = [];

const NO_SNAPSHOTS: Readonly<Record<string, unknown>> = {};

const NOT_A_CHILD: AutoChildChat = {
  insertions: undefined,
  composerPlaceholder: undefined,
  task: null,
};

export const useAutoChildChat = ({ session, agent, tree }: Params): AutoChildChat => {
  const events = useTranscript(agent.id);
  const images = useMemo(() => briefImagesOf({ events }), [events]);
  const endSlot = useMemo(() => childEndSlotOf({ events }), [events]);
  const executed = useExecutedRoutingOf({ agent });
  const delegation = tree?.kind === 'child' ? tree.delegation : null;
  const leadAgentId = tree?.view.tree.rootAgentId ?? null;
  const phase = tree?.view.tree.phase ?? null;
  const delegations = tree?.view.delegations ?? NO_DELEGATIONS;
  const launchSnapshots = tree?.view.launchSnapshots ?? NO_SNAPSHOTS;

  return useMemo(() => {
    if (delegation === null || leadAgentId === null) {
      return NOT_A_CHILD;
    }
    const isReplaced = isAutoDelegationReplaced({ delegation, delegations });
    const isLeadActive = phase !== null && isAutoLeadActiveOf({ phase });
    const card = delegationCardOf({ delegation, childAgent: agent, isReplaced, isLeadActive });
    return {
      insertions: [
        {
          key: `auto-child-brief-${agent.id}`,
          beforeMs: 0,
          node: (
            <AutoChildBrief
              card={card}
              images={images}
              given={childGivenOf({ agentId: agent.id, delegations, launchSnapshots })}
              routing={executedRoutingOf({
                executed,
                fallback: {
                  provider: card.provider,
                  model: card.model,
                  effort: card.effort,
                  route: null,
                },
              })}
            />
          ),
        },
        {
          key: `auto-child-end-${agent.id}`,
          beforeMs: endSlot,
          node: (
            <AutoChildEnd
              sessionId={session.id}
              leadAgentId={leadAgentId}
              delegation={delegation}
              card={card}
              agent={agent}
              isReplaced={isReplaced}
              isLeadActive={isLeadActive}
            />
          ),
        },
      ],
      composerPlaceholder: `Message ${card.roleLabel}`,
      task: card.task,
    };
  }, [
    agent,
    delegation,
    leadAgentId,
    phase,
    delegations,
    launchSnapshots,
    executed,
    images,
    endSlot,
    session.id,
  ]);
};
