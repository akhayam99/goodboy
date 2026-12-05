import { brandId, type AcpAgent, type AcpAgentId, type IsoDateTime } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { deleteAcpAgent, insertAcpAgent, listAcpAgents } from './acp-agent';

const northwind: AcpAgent = {
  id: brandId<AcpAgentId>({ value: 'agent-northwind' }),
  name: 'Northwind agent',
  command: 'notify-relay',
  args: ['--stdio', '--profile', 'ledger core'],
  createdAt: brandId<IsoDateTime>({ value: '2026-12-05T09:00:00.000Z' }),
};

const acme: AcpAgent = {
  ...northwind,
  id: brandId<AcpAgentId>({ value: 'agent-acme' }),
  name: 'Acme agent',
  args: [],
  createdAt: brandId<IsoDateTime>({ value: '2026-12-05T10:00:00.000Z' }),
};

describe('acp agents', () => {
  it('stores an agent with its arguments and lists them oldest first', async () => {
    const db = await makeMigratedTestDatabase();
    await insertAcpAgent({ db, agent: acme });
    await insertAcpAgent({ db, agent: northwind });

    expect(await listAcpAgents({ db })).toEqual([northwind, acme]);
  });

  it('reads a damaged argument column as no arguments', async () => {
    const db = await makeMigratedTestDatabase();
    await insertAcpAgent({ db, agent: northwind });
    await db.execute('UPDATE acp_agents SET args = ?', ['not json']);

    expect((await listAcpAgents({ db }))[0]?.args).toEqual([]);
  });

  it('deletes one agent and leaves the rest', async () => {
    const db = await makeMigratedTestDatabase();
    await insertAcpAgent({ db, agent: northwind });
    await insertAcpAgent({ db, agent: acme });

    await deleteAcpAgent({ db, id: northwind.id });

    expect((await listAcpAgents({ db })).map((agent) => agent.name)).toEqual(['Acme agent']);
  });
});
