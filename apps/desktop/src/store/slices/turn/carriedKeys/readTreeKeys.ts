import { getAutoTree, getAutoTreeByRootAgent, listAutoDelegations } from '@goodboy/db';
import type { AgentId, AutoTreeId, ProviderId } from '@goodboy/types';
import { tauriDatabase } from '../../../../shared/lib/db';
import { fullTranscriptOf } from '../../transcripts/fullTranscriptOf';
import type { GetFn } from '../types';
import { treeKeysSentTo } from './treeKeysSentTo';

type Params = {
  readonly get: GetFn;
  readonly agentId: AgentId;
  readonly treeId: AutoTreeId | null;
  readonly provider: ProviderId;
  readonly model: string;
};

export const readTreeKeys = async ({
  get,
  agentId,
  treeId,
  provider,
  model,
}: Params): Promise<ReadonlySet<string>> => {
  const tree =
    treeId === null
      ? await getAutoTreeByRootAgent({ db: tauriDatabase, rootAgentId: agentId })
      : await getAutoTree({ db: tauriDatabase, treeId });
  if (tree === null && treeId !== null) {
    throw new Error('the work this agent belongs to is not there');
  }
  const delegations =
    tree === null ? [] : await listAutoDelegations({ db: tauriDatabase, treeId: tree.id });
  const childIds = [...new Set(delegations.map((delegation) => delegation.childAgentId))];
  const [lead, ...children] = await Promise.all(
    [tree?.rootAgentId ?? agentId, ...childIds].map((id) => fullTranscriptOf({ get, agentId: id })),
  );
  return treeKeysSentTo({ lead: lead ?? [], children, delegations, provider, model });
};
