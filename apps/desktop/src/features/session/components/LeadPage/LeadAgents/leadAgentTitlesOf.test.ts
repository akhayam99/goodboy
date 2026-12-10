import { describe, expect, it } from 'vitest';
import type { AutoDelegation } from '@goodboy/db';
import { brandId, type AgentId, type AgentStatus } from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import { FIXTURE_NOW, aDelegation, aView } from '../../../../auto/testing/autoViewFixtures';
import { leadAgentTitlesOf } from './leadAgentTitlesOf';

const SCOUT = brandId<AgentId>({ value: 'agent-scout' });

const scoutOf = ({ status }: { readonly status: AgentStatus }) =>
  anAgent({ id: SCOUT, name: 'Scout', kind: 'scout', status });

const settled = ({ summary }: { readonly summary: string }): AutoDelegation =>
  aDelegation({
    key: 'scout',
    role: 'scout',
    state: 'settled',
    outcome: 'completed',
    settledAt: FIXTURE_NOW + 1_000,
    result: { schemaVersion: 1, declared: { completion: 'done', summary }, verified: {} },
  });

const open = aDelegation({ key: 'scout', role: 'scout', state: 'running' });

describe('what the Agents list calls an agent', () => {
  it('is its task while it works', () => {
    const titles = leadAgentTitlesOf({
      views: [aView({ delegations: [open] })],
      agents: [scoutOf({ status: 'running' })],
    });

    expect(titles.get(SCOUT)).toBe('work for scout');
  });

  it('is what it reported once it ended', () => {
    const titles = leadAgentTitlesOf({
      views: [aView({ delegations: [settled({ summary: 'Found two callers in ledger-core.' })] })],
      agents: [scoutOf({ status: 'completed' })],
    });

    expect(titles.get(SCOUT)).toBe('Found two callers in ledger-core.');
  });

  it('follows the latest work of an agent that was sent back', () => {
    const first = settled({ summary: 'Found one caller.' });
    const second = {
      ...settled({ summary: 'Found both callers.' }),
      id: brandId<AutoDelegation['id']>({ value: 'delegation-scout-again' }),
      createdAt: FIXTURE_NOW + 60_000,
    };
    const titles = leadAgentTitlesOf({
      views: [aView({ delegations: [second, first] })],
      agents: [scoutOf({ status: 'completed' })],
    });

    expect(titles.get(SCOUT)).toBe('Found both callers.');
  });

  it('is the task again when an agent that ended starts to work again', () => {
    const titles = leadAgentTitlesOf({
      views: [aView({ delegations: [settled({ summary: 'Found two callers.' })] })],
      agents: [scoutOf({ status: 'running' })],
    });

    expect(titles.get(SCOUT)).toBe('work for scout');
  });

  it('leaves out an agent the Lead did not start', () => {
    const titles = leadAgentTitlesOf({
      views: [aView()],
      agents: [scoutOf({ status: 'completed' })],
    });

    expect(titles.has(SCOUT)).toBe(false);
  });
});
