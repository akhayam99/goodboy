import { listAcpAgents } from '@goodboy/db/acp-agent';
import { tauriDatabase } from '../../../shared/lib/db';
import { applyAcpAgents } from './applyAcpAgents';
import type { SetFn } from './types';

type Deps = {
  readonly set: SetFn;
};

export const loadAcpAgents =
  ({ set }: Deps) =>
  async (): Promise<void> => {
    const agents = await listAcpAgents({ db: tauriDatabase });
    applyAcpAgents({ set, agents });
  };
