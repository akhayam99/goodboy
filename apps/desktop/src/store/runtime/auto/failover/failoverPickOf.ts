import { browserAskOf, type AutoDelegationRole } from '@goodboy/core/auto';
import type { AutoDelegation, AutoTree } from '@goodboy/db';
import { PROVIDER_IDS, type ProviderId } from '@goodboy/types';
import { textFieldOf } from '../../../../shared/utils/textFieldOf';
import { askedEffortOf } from '../childRouting/askedEffortOf';
import { inputRefsOf } from '../childRouting/inputRefsOf';
import { writerFamilyOf } from '../childRouting/writerFamilyOf';
import type { RoutingOutcome } from '../ports';
import type { AgentVerbContext } from '../verbContext';

type Params = Readonly<{
  ctx: AgentVerbContext;
  tree: AutoTree;
  delegation: AutoDelegation;
  from: ProviderId;
  role: AutoDelegationRole;
}>;

export type FailoverPick = Readonly<{
  outcome: Extract<RoutingOutcome, { kind: 'ready' }>;
  target: ProviderId;
}>;

export const failoverPickOf = async ({
  ctx,
  tree,
  delegation,
  from,
  role,
}: Params): Promise<FailoverPick | null> => {
  const { routing } = delegation;
  const outcome = await ctx.ports.resolveRouting({
    sessionId: tree.sessionId,
    role,
    fields: {
      effort: askedEffortOf({ routing }),
      taskType: textFieldOf({ source: delegation.request, key: 'taskType' }) ?? undefined,
      difficulty:
        textFieldOf({ source: routing, key: 'weight' }) ??
        textFieldOf({ source: delegation.request, key: 'difficulty' }) ??
        undefined,
    },
    promptText: textFieldOf({ source: delegation.request, key: 'task' }) ?? '',
    writerFamily: await writerFamilyOf({
      ctx,
      tree,
      role,
      inputs: inputRefsOf({ delegation }),
    }),
    failedStarts: [from],
    ...(browserAskOf({ request: delegation.request }) !== null && { isInBrowser: true }),
  });
  if (outcome.kind !== 'ready') {
    return null;
  }
  const target = PROVIDER_IDS.find((id) => id === outcome.provider);
  return target === undefined || target === from ? null : { outcome, target };
};
