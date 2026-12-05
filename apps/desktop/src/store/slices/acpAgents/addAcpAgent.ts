import { checkAcpCommand } from '@goodboy/core/providers';
import { insertAcpAgent } from '@goodboy/db/acp-agent';
import { brandId, type AcpAgent, type AcpAgentId, type IsoDateTime } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { applyAcpAgents } from './applyAcpAgents';
import type { GetFn, SetFn } from './types';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

export type AddAcpAgentParams = {
  readonly name: string;
  readonly command: string;
  readonly argsText: string;
};

export const addAcpAgent =
  ({ set, get }: Deps) =>
  async ({ name, command, argsText }: AddAcpAgentParams): Promise<AcpAgent> => {
    const trimmedName = name.trim();
    if (trimmedName === '') {
      throw new Error('Give the agent a name.');
    }
    const checked = checkAcpCommand({ command, argsText });
    if (checked.kind === 'invalid') {
      throw new Error(checked.reason);
    }
    const agent: AcpAgent = {
      id: brandId<AcpAgentId>({ value: crypto.randomUUID() }),
      name: trimmedName,
      command: checked.command,
      args: checked.args,
      createdAt: brandId<IsoDateTime>({ value: new Date().toISOString() }),
    };
    await insertAcpAgent({ db: tauriDatabase, agent });
    applyAcpAgents({ set, agents: [...get().acpAgents, agent] });
    void get().refreshProviders();
    return agent;
  };
