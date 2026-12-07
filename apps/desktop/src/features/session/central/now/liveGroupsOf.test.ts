// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type AgentId, type IsoDateTime } from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import {
  aDelegation,
  aView,
  FIXTURE_NOW,
  FIXTURE_ROOT,
} from '../../../auto/testing/autoViewFixtures';
import { liveGroupsOf } from './liveGroupsOf';
import { aNowAgent, NOW_SESSION, NOW_STARTED_AT, nowModelOf } from './testing/nowModelOf';

describe('liveGroupsOf', () => {
  it('nests Auto children and never repeats them as agent groups', () => {
    const root = anAgent({
      id: FIXTURE_ROOT,
      sessionId: NOW_SESSION,
      kind: 'auto',
      name: 'Check the payout docs',
      status: 'running',
      startedAt: NOW_STARTED_AT,
    });
    const fixer = anAgent({
      id: brandId<AgentId>({ value: 'agent-fixer' }),
      sessionId: NOW_SESSION,
      parentAgentId: FIXTURE_ROOT,
      name: 'Fixer',
      status: 'running',
    });
    const view = aView({
      phase: 'waiting',
      delegations: [aDelegation({ key: 'fixer', role: 'implementer', state: 'running' })],
    });
    const agents = [root, fixer];
    const groups = liveGroupsOf({
      model: nowModelOf({ agents, autoTrees: [view] }),
      agents,
      now: FIXTURE_NOW,
    });

    expect(groups.map((group) => group.kind)).toEqual(['auto']);
    expect(groups[0]?.children).toHaveLength(1);
  });

  it('keeps one child per agent when the Lead delegates to the same agent again', () => {
    const root = anAgent({
      id: FIXTURE_ROOT,
      sessionId: NOW_SESSION,
      kind: 'auto',
      name: 'Check the payout docs',
      status: 'running',
      startedAt: NOW_STARTED_AT,
    });
    const fixerId = brandId<AgentId>({ value: 'agent-fixer' });
    const fixer = anAgent({
      id: fixerId,
      sessionId: NOW_SESSION,
      parentAgentId: FIXTURE_ROOT,
      name: 'Fixer',
      status: 'running',
    });
    const attempt = ({ key, state }: { key: string; state: 'settled' | 'running' }) => ({
      ...aDelegation({
        key,
        role: 'implementer',
        state,
        outcome: state === 'settled' ? ('blocked' as const) : null,
      }),
      childAgentId: fixerId,
    });
    const view = aView({
      phase: 'waiting',
      delegations: [
        { ...attempt({ key: 'first', state: 'settled' }), slot: 2, createdAt: 1_000 },
        { ...attempt({ key: 'retry-1', state: 'settled' }), slot: 1, createdAt: 2_000 },
        { ...attempt({ key: 'retry-2', state: 'running' }), slot: 0, createdAt: 3_000 },
      ],
    });
    const agents = [root, fixer];
    const groups = liveGroupsOf({
      model: nowModelOf({ agents, autoTrees: [view] }),
      agents,
      now: FIXTURE_NOW,
    });

    expect(groups[0]?.children).toHaveLength(1);
    const [child] = groups[0]?.kind === 'auto' ? groups[0].children : [];
    expect(child?.delegationId).toBe('delegation-retry-2');
  });

  it('orders by state first, failed then waiting then working, and by start time inside a state', () => {
    type MinuteParams = { readonly minute: number };
    const startedAt = ({ minute }: MinuteParams) =>
      brandId<IsoDateTime>({ value: `2026-05-01T10:0${minute}:00.000Z` });
    type StatusParams = { readonly status: 'running' | 'blocked' | 'failed' };
    const groupsWith = ({ status }: StatusParams) => {
      const agents = [
        {
          ...aNowAgent({ key: 'third', name: 'Rebuild the index', status: 'running' }),
          startedAt: startedAt({ minute: 3 }),
        },
        {
          ...aNowAgent({ key: 'first', name: 'Add the limit table', status: 'running' }),
          startedAt: startedAt({ minute: 1 }),
        },
        {
          ...aNowAgent({ key: 'second', name: 'Check the docs', status }),
          startedAt: startedAt({ minute: 2 }),
        },
      ];
      return liveGroupsOf({ model: nowModelOf({ agents }), agents, now: FIXTURE_NOW }).map(
        (group) => [group.title, group.state],
      );
    };

    expect(groupsWith({ status: 'running' })).toEqual([
      ['Add the limit table', 'working'],
      ['Check the docs', 'working'],
      ['Rebuild the index', 'working'],
    ]);
    expect(groupsWith({ status: 'blocked' })).toEqual([
      ['Check the docs', 'waiting'],
      ['Add the limit table', 'working'],
      ['Rebuild the index', 'working'],
    ]);
    expect(groupsWith({ status: 'failed' })).toEqual([
      ['Check the docs', 'failed'],
      ['Add the limit table', 'working'],
      ['Rebuild the index', 'working'],
    ]);
  });
});
