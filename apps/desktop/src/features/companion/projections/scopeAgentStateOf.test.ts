// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type IsoDateTime, type ProviderRunId, type TurnState } from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import { aDelegation, aPlanRow, aView } from '../../auto/testing/autoViewFixtures';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { fixtureOf } from '../actions/testing/decideTestKit';
import { agentRowOf } from './agentRowOf';
import type { WorkspaceScope } from './workspaceScope';

const BLOCKED: TurnState = {
  kind: 'blocked',
  runId: brandId<ProviderRunId>({ value: 'run-ask' }),
  blockedAt: brandId<IsoDateTime>({ value: '2026-11-06T10:00:00.000Z' }),
};

const implementer = aDelegation({ key: 'impl', role: 'implementer', state: 'running' });

type RowParams = {
  readonly view: AutoTreeView;
  readonly turns?: Readonly<Record<string, TurnState>>;
};

const leadRowOf = ({ view, turns = {} }: RowParams) => {
  const sessionId = view.tree.sessionId;
  const lead = anAgent({ id: view.tree.rootAgentId, sessionId, kind: 'auto', status: 'completed' });
  const scope = fixtureOf<WorkspaceScope>({
    value: {
      agents: { [sessionId]: [lead] },
      trees: { [sessionId]: [view] },
      openQuestions: {},
      turnStates: turns,
      endedAgentIds: [],
      telemetry: {},
      transcripts: {},
    },
  });
  return agentRowOf({ scope, sessionId, agent: lead, now: 0 });
};

describe('the Lead on the phone', () => {
  it('needs you and can still be stopped while an agent asks and another works', () => {
    const row = leadRowOf({
      view: aView({ phase: 'waiting', delegations: [implementer] }),
      turns: { [implementer.childAgentId]: BLOCKED },
    });

    expect(row).toMatchObject({ state: 'waiting', words: 'Needs you', canStop: true });
    expect(row.stopTreeActionId).not.toBeNull();
  });

  it('offers no Stop while only a plan waits', () => {
    const row = leadRowOf({ view: aView({ phase: 'waiting', artifacts: [aPlanRow()] }) });

    expect(row).toMatchObject({ state: 'waiting', canStop: false, stopTreeActionId: null });
  });
});
