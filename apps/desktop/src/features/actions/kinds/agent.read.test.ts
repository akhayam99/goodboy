// @vitest-environment happy-dom

import { ALL_READ } from '../../../shared/lib/allRead';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderPolicy,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { EMPTY_OVERRIDES, anAgent, aSession } from '@goodboy/types/testing';
import { STORE_IMPORT_TIMEOUT_MS, importStore, type StoryStore } from '../../../store/storyHarness';
import { questionFixture } from '../../../__tests__/helpers/actionFixtures';
import { readingActionsOf } from '../readingActionsOf';
import { resolveActions } from '../resolveActions';
import { AGENT_KIND } from './agent';

const SESSION = brandId<SessionId>({ value: 'session-harborline' });
const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const AGENT = brandId<AgentId>({ value: 'agent-ledger-core' });
const AT = brandId<IsoDateTime>({ value: '2026-12-01T09:00:00.000Z' });
const TARGET = { kind: 'agent', sessionId: SESSION, agentId: AGENT } as const;

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type RowParams = { readonly status: 'failed' | 'completed' };

const agentRow = ({ status }: RowParams) =>
  anAgent({ id: AGENT, sessionId: SESSION, name: 'Implementer', status });

beforeEach(() => {
  useAppStore.setState({
    sessions: [aSession({ id: SESSION, workspaceId: WORKSPACE })],
    currentWorkspaceId: WORKSPACE,
    workspaceOverrides: {},
    sessionPhaseRuns: { [SESSION]: [agentRow({ status: 'failed' })] },
    lightAgentSessions: {},
    agentTurnState: { [AGENT]: { kind: 'idle', lastActivityAt: AT } },
    agentKindOverride: {},
    agentProviderOverride: {},
    autoTreeViews: {},
    sessionOpenQuestions: {},
    settings: {},
    transcripts: {},
  });
});

const factsOf = () => {
  const facts = AGENT_KIND.facts({ state: useAppStore.getState(), target: TARGET });
  if (facts === null) {
    throw new Error('no facts');
  }
  return facts;
};

const idsAt = () => {
  const facts = factsOf();
  const reads = AGENT_KIND.readOf?.({ facts }) ?? ALL_READ;
  return {
    read: reads.record,
    ids: resolveActions({ definitions: AGENT_KIND.actions, facts, reads }).map(
      (action) => action.id,
    ),
    reading: readingActionsOf({ definitions: AGENT_KIND.actions, reads }),
  };
};

describe('the agent state button before the questions are read', () => {
  it('is not drawn, and a slot is held for it', () => {
    const result = idsAt();

    expect(result.read).toBe('reading');
    expect(result.ids).not.toContain('agent.close');
    expect(result.reading.map((action) => action.id)).toContain('agent.close');
  });

  it('is not drawn while the agent rows are still the light ones', () => {
    useAppStore.setState({
      sessionOpenQuestions: { [SESSION]: [] },
      lightAgentSessions: { [SESSION]: true },
    });

    expect(idsAt().ids).not.toContain('agent.close');
  });

  it('is drawn once the questions are read and none is open', () => {
    useAppStore.setState({ sessionOpenQuestions: { [SESSION]: [] } });

    const result = idsAt();

    expect(result.read).toBe('read');
    expect(result.ids).toContain('agent.close');
    expect(result.reading).toEqual([]);
  });

  it('appears for an agent that waits on you only after its question is read', () => {
    useAppStore.setState({
      sessionPhaseRuns: { [SESSION]: [agentRow({ status: 'completed' })] },
      sessionOpenQuestions: {
        [SESSION]: [questionFixture({ sessionId: SESSION, createdByAgentId: AGENT })],
      },
    });

    expect(idsAt().ids).toContain('agent.close');
  });

  it('is absent, not guessed, for the same agent before the questions are read', () => {
    useAppStore.setState({
      sessionPhaseRuns: { [SESSION]: [agentRow({ status: 'completed' })] },
    });

    expect(idsAt().ids).not.toContain('agent.close');
  });
});

describe('the provider of an agent that has no choice of its own', () => {
  const POLICY: ProviderPolicy = [
    { id: 'codex', state: 'on' },
    { id: 'anthropic', state: 'backup' },
  ];

  it('follows the first provider the user turned on when the session is gone', () => {
    useAppStore.setState({
      sessions: [],
      workspaceOverrides: { [WORKSPACE]: { ...EMPTY_OVERRIDES, providerPool: POLICY } },
    });

    expect(factsOf().provider).toBe('codex');
  });

  it('follows the workspace default when no order was set', () => {
    useAppStore.setState({
      sessions: [],
      workspaceOverrides: { [WORKSPACE]: { ...EMPTY_OVERRIDES, defaultProviderId: 'cursor' } },
    });

    expect(factsOf().provider).toBe('cursor');
  });

  it('keeps the provider the session itself chose', () => {
    useAppStore.setState({
      workspaceOverrides: { [WORKSPACE]: { ...EMPTY_OVERRIDES, providerPool: POLICY } },
    });

    expect(factsOf().provider).toBe(
      useAppStore.getState().sessions[0]?.providerPreference.defaultProvider,
    );
  });
});
