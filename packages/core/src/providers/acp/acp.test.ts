import { afterEach, describe, expect, it } from 'vitest';
import { brandId, type AcpAgent, type AcpAgentId, type IsoDateTime } from '@goodboy/types';
import { providerIdOf } from '@goodboy/types/helpers';
import { isAutoOwnProvider } from '../../auto/providers';
import { MODEL_CATALOGS } from '../catalogs';
import { costCoverage } from '../cost-coverage';
import { getProviderModelPrice } from '../model-price';
import { providerFlags } from '../providerFlags';
import { resolveModelArgs } from '../resolveModelArgs';
import { setAcpAgents } from './acpCatalog';
import { checkAcpCommand, splitAcpArgs } from './acpCommand';
import { acpRunOf } from './acpRun';

const agent: AcpAgent = {
  id: brandId<AcpAgentId>({ value: 'agent-northwind' }),
  name: 'Northwind agent',
  command: 'notify-relay',
  args: ['--stdio'],
  createdAt: brandId<IsoDateTime>({ value: '2026-12-05T09:00:00.000Z' }),
};

afterEach(() => {
  setAcpAgents({ agents: [] });
});

describe('the agent catalog', () => {
  it('lists one row per agent, named as the user named it', () => {
    expect(MODEL_CATALOGS.acp).toEqual([]);
    expect(providerFlags({ id: 'acp' }).hasAcpAgent).toBe(true);

    setAcpAgents({ agents: [agent] });

    expect(MODEL_CATALOGS.acp.map((model) => [model.key, model.label])).toEqual([
      ['agent-northwind/agent', 'Northwind agent'],
    ]);
    expect(MODEL_CATALOGS.acp[0]?.presentation.group).toBe('Northwind agent');
  });

  it('starts the agent through its own run, by key or by cli id, and none once removed', () => {
    setAcpAgents({ agents: [agent] });

    const byKey = acpRunOf({ model: 'agent-northwind/agent' });
    const byCliId = acpRunOf({ model: 'agent-northwind' });

    expect(byKey).toEqual(byCliId);
    expect(byKey).toEqual({
      agentId: 'agent-northwind',
      name: 'Northwind agent',
      command: 'notify-relay',
      args: ['--stdio'],
    });
    setAcpAgents({ agents: [] });
    expect(acpRunOf({ model: 'agent-northwind/agent' })).toBeNull();
  });

  it('hands the run the agent id as its model argument', () => {
    setAcpAgents({ agents: [agent] });

    const resolved = resolveModelArgs({
      provider: 'acp',
      selection: { key: 'agent-northwind/agent' },
    });

    expect(resolved.args).toEqual(['--acp-agent', 'agent-northwind']);
  });
});

describe('what a generic agent reports', () => {
  it('has no price, so spend says unknown', () => {
    setAcpAgents({ agents: [agent] });

    expect(getProviderModelPrice({ provider: 'acp', model: 'agent-northwind/agent' })).toBeNull();
    expect(costCoverage({ provider: 'acp', model: 'agent-northwind/agent' })).toBe('unpriced');
  });

  it('is never picked by Auto', () => {
    expect(isAutoOwnProvider({ provider: 'acp' })).toBe(false);
  });

  it('reads any stored provider id as itself when known and as an agent when not', () => {
    expect(providerIdOf({ value: 'codex' })).toBe('codex');
    expect(providerIdOf({ value: 'northwind-agent' })).toBe('acp');
  });
});

describe('checkAcpCommand', () => {
  it('splits quoted arguments and keeps an empty list when there are none', () => {
    expect(splitAcpArgs({ text: '--stdio --profile "ledger core"' })).toEqual([
      '--stdio',
      '--profile',
      'ledger core',
    ]);
    expect(checkAcpCommand({ command: ' notify-relay ', argsText: '' })).toEqual({
      kind: 'ok',
      command: 'notify-relay',
      args: [],
    });
  });

  it('refuses an empty command, a command with spaces and an unclosed quote', () => {
    expect(checkAcpCommand({ command: ' ', argsText: '' }).kind).toBe('invalid');
    expect(checkAcpCommand({ command: 'notify-relay --stdio', argsText: '' }).kind).toBe('invalid');
    expect(checkAcpCommand({ command: 'notify-relay', argsText: '"open' }).kind).toBe('invalid');
  });
});
