import { deleteAcpAgent } from '@goodboy/db/acp-agent';
import type { AcpAgentId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { applyAcpAgents } from './applyAcpAgents';
import type { GetFn, SetFn } from './types';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

type Params = {
  readonly id: AcpAgentId;
};

export const removeAcpAgent =
  ({ set, get }: Deps) =>
  async ({ id }: Params): Promise<void> => {
    await deleteAcpAgent({ db: tauriDatabase, id });
    applyAcpAgents({
      set,
      agents: get().acpAgents.filter((agent) => agent.id !== id),
    });
    void get().refreshProviders();
  };
