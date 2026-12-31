import { useMemo } from 'react';
import { browserAskOf } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';
import type { Agent, Session } from '@goodboy/types';
import { useAppStore, useTranscript } from '../../../../store';
import { useAgentRouting } from '../../../../shared/hooks/useAgentRouting';
import type { TranscriptInsertion } from '../../../../shared/types/transcriptInsertion';
import { classifyAgent } from '../../../session/agent-kind';
import { agentPageTitleOf } from '../../../session/agentPageTitleOf';
import { agentTaskLabelOf } from '../../agentTaskLabelOf';
import type { AutoTreeOfAgent } from '../../autoTreeOfAgent';
import { AgentPageSteps } from '../../browserSteps/AgentPageSteps';
import { delegationCardOf } from '../../chat/delegationCardOf';
import { isAutoDelegationReplaced } from '../../isAutoDelegationReplaced';
import { isAutoLeadActiveOf } from '../../isAutoLeadActiveOf';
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
  const routing = useAgentRouting({ agent });
  const kindOverride = useAppStore((state) => state.agentKindOverride[agent.id] ?? null);
  const views = useAppStore((state) => state.autoTreeViews[session.id]);
  const delegation = tree?.kind === 'child' ? tree.delegation : null;
  const leadAgentId = tree?.view.tree.rootAgentId ?? null;
  const phase = tree?.view.tree.phase ?? null;
  const delegations = tree?.view.delegations ?? NO_DELEGATIONS;
  const launchSnapshots = tree?.view.launchSnapshots ?? NO_SNAPSHOTS;

  return useMemo(() => {
    if (delegation === null || leadAgentId === null || routing === null) {
      return NOT_A_CHILD;
    }
    const isReplaced = isAutoDelegationReplaced({ delegation, delegations });
    const isLeadActive = phase !== null && isAutoLeadActiveOf({ phase });
    const card = delegationCardOf({ delegation, childAgent: agent, isReplaced, isLeadActive });
    const hasTab = (browserAskOf({ request: delegation.request })?.tabId ?? null) !== null;
    const headTitle = agentPageTitleOf({
      name: agent.name,
      kind: classifyAgent({ agent, override: kindOverride }),
      label: null,
      task: agentTaskLabelOf({ views, agentId: agent.id }),
      brief: null,
    });
    return {
      insertions: [
        {
          key: `auto-child-brief-${agent.id}`,
          beforeMs: 0,
          node: (
            <AutoChildBrief
              headTitle={headTitle}
              card={card}
              images={images}
              given={childGivenOf({ agentId: agent.id, delegations, launchSnapshots })}
              routing={routing}
            />
          ),
        },
        ...(hasTab
          ? [
              {
                key: `auto-child-steps-${agent.id}`,
                beforeMs: endSlot,
                node: <AgentPageSteps sessionId={session.id} delegation={delegation} />,
              },
            ]
          : []),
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
    kindOverride,
    views,
    delegation,
    leadAgentId,
    phase,
    delegations,
    launchSnapshots,
    routing,
    images,
    endSlot,
    session.id,
  ]);
};
