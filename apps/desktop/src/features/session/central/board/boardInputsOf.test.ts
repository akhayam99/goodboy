// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { AutoPhase } from '@goodboy/db';
import { brandId, type AgentId, type AgentStatus, type MountId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import { agentFixture } from '../../../../__tests__/helpers/actionFixtures';
import { FIXTURE_ROOT, aDelegation, aPlanRow, aView } from '../../../auto/testing/autoViewFixtures';
import { deriveSessionStage } from '../../../../store/slices/session-view/deriveSessionStage';
import { boardInputsOf } from './boardInputsOf';
import { branchFactsFor } from './branchFactsFor';

type LeadParams = {
  readonly phase: AutoPhase;
  readonly status: AgentStatus;
};

const leadOf = ({ phase, status }: LeadParams) =>
  boardInputsOf({
    agents: [agentFixture({ id: FIXTURE_ROOT, status })],
    questions: [],
    views: [aView({ phase })],
    runTurns: {},
    endedAgentIds: new Set(),
  }).leads[0];

const HELPER = brandId<AgentId>({ value: 'agent-helper' });
const NESTED = brandId<AgentId>({ value: 'agent-nested' });
const LEDGER = brandId<MountId>({ value: 'mount-ledger-core' });
const NOTIFY = brandId<MountId>({ value: 'mount-notify-relay' });

describe('boardInputsOf', () => {
  it('files a helper of a helper under the Lead at the top', () => {
    const inputs = boardInputsOf({
      agents: [
        agentFixture({ id: FIXTURE_ROOT, status: 'running' }),
        agentFixture({ id: HELPER, status: 'running', parentAgentId: FIXTURE_ROOT }),
        agentFixture({ id: NESTED, status: 'completed', parentAgentId: HELPER }),
      ],
      questions: [],
      views: [aView({ phase: 'deciding' })],
      runTurns: {},
      endedAgentIds: new Set(),
    });

    expect(inputs.leads.map((lead) => lead.id)).toEqual([FIXTURE_ROOT]);
    expect(inputs.agents.map((agent) => [agent.id, agent.leadId])).toEqual([
      [HELPER, FIXTURE_ROOT],
      [NESTED, FIXTURE_ROOT],
    ]);
  });

  it('reads a Lead root through the Lead stop model, not the agent status', () => {
    expect(leadOf({ phase: 'deciding', status: 'completed' })).toMatchObject({
      isRunning: true,
      isBlocked: false,
      isFailed: false,
    });
    expect(leadOf({ phase: 'finished', status: 'running' })).toMatchObject({
      isRunning: false,
      isBlocked: false,
      isFailed: false,
    });
  });

  it('marks a blocked Lead as failed and a resting Lead as neither', () => {
    expect(leadOf({ phase: 'blocked', status: 'completed' })).toMatchObject({
      isRunning: false,
      isBlocked: false,
      isFailed: true,
    });
    expect(leadOf({ phase: 'done', status: 'completed' })).toMatchObject({
      isRunning: false,
      isBlocked: false,
      isFailed: false,
    });
  });

  it('tells a plan that waits for approval from an ask, and the row stage says so', () => {
    const { leads } = boardInputsOf({
      agents: [agentFixture({ id: FIXTURE_ROOT, status: 'running' })],
      questions: [],
      views: [aView({ phase: 'waiting', artifacts: [aPlanRow()] })],
      runTurns: {},
      endedAgentIds: new Set(),
    });

    expect(leads).toEqual([expect.objectContaining({ isBlocked: false, isPlanWaiting: true })]);
    const facts = branchFactsFor({
      session: aSession(),
      branch: null,
      asks: [],
      agents: [],
      leads,
    });
    expect(deriveSessionStage(facts).attention).toBe('plan-approval');
  });

  it('lists the branches its children used and never the routing default', () => {
    const inputs = boardInputsOf({
      agents: [
        agentFixture({ id: FIXTURE_ROOT, status: 'running' }),
        agentFixture({
          id: HELPER,
          status: 'running',
          parentAgentId: FIXTURE_ROOT,
          mountId: LEDGER,
        }),
        agentFixture({ id: NESTED, status: 'running', parentAgentId: HELPER, mountId: NOTIFY }),
      ],
      questions: [],
      views: [aView({ phase: 'deciding' })],
      runTurns: {},
      endedAgentIds: new Set(),
    });

    expect(inputs.leads[0]?.mountIds).toEqual([LEDGER, NOTIFY]);
  });

  it('keeps the branch of an earlier generation and of a delegation target with no mount', () => {
    const first = aDelegation({ key: 'helper', role: 'implementer', state: 'settled' });
    const second = aDelegation({ key: 'nested', role: 'implementer', state: 'running' });
    const inputs = boardInputsOf({
      agents: [agentFixture({ id: FIXTURE_ROOT, status: 'running', mountId: NOTIFY })],
      questions: [],
      views: [
        aView({
          phase: 'deciding',
          delegations: [
            { ...first, target: { mountId: LEDGER } },
            { ...second, generation: 2, target: { mountId: NOTIFY } },
          ],
        }),
      ],
      runTurns: {},
      endedAgentIds: new Set(),
    });

    expect(inputs.leads[0]?.mountIds).toEqual([NOTIFY, LEDGER]);
  });

  it('adds the worktrees the turns of the run touched', () => {
    const inputs = boardInputsOf({
      agents: [
        agentFixture({ id: FIXTURE_ROOT, status: 'running' }),
        agentFixture({ id: HELPER, status: 'running', parentAgentId: FIXTURE_ROOT }),
      ],
      questions: [],
      views: [aView({ phase: 'deciding' })],
      runTurns: {},
      endedAgentIds: new Set(),
      touchedMountIds: new Map([[HELPER, [brandId<MountId>({ value: LEDGER })]]]),
    });

    expect(inputs.leads[0]?.mountIds).toEqual([LEDGER]);
  });
});
