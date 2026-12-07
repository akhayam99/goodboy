import { describe, expect, it } from 'vitest';
import { brandId } from '@goodboy/types';
import type { Agent, AgentId, SessionId } from '@goodboy/types';
import { agentHeadMetaOf } from './agentHeadMetaOf';

const agentOf = (overrides: Partial<Agent>): Agent => ({
  id: brandId<AgentId>({ value: 'agent-harborline' }),
  sessionId: brandId<SessionId>({ value: 'session-harborline' }),
  ordinal: 0,
  name: 'Helper',
  status: 'running',
  ...overrides,
});

describe('agentHeadMetaOf', () => {
  it('names the branch and the model of an agent', () => {
    const agent = agentOf({ branch: 'ak/ledger-rounding', modelOverride: 'claude-sonnet-5-5' });

    expect(agentHeadMetaOf({ agent })).toBe('ak/ledger-rounding · claude-sonnet-5-5');
  });

  it('leaves out what an agent does not carry', () => {
    expect(agentHeadMetaOf({ agent: agentOf({ branch: 'ak/ledger-rounding' }) })).toBe(
      'ak/ledger-rounding',
    );
  });

  it('is empty when the agent carries neither', () => {
    expect(agentHeadMetaOf({ agent: agentOf({}) })).toBeNull();
  });
});
