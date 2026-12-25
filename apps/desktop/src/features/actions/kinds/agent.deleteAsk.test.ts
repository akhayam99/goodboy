// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type AgentId, type IsoDateTime, type ProviderRunId } from '@goodboy/types';
import { aSession, anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import {
  FIXTURE_ROOT,
  FIXTURE_SESSION,
  aDelegation,
  aView,
} from '../../auto/testing/autoViewFixtures';
import { resolveActions } from '../resolveActions';
import { AGENT_KIND } from './agent';

const AT = brandId<IsoDateTime>({ value: '2026-12-25T09:00:00.000Z' });
const FIRST = brandId<AgentId>({ value: 'agent-first' });
const SECOND = brandId<AgentId>({ value: 'agent-second' });

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type SeedParams = {
  readonly live: ReadonlyArray<AgentId>;
};

const seed = ({ live }: SeedParams): void => {
  useAppStore.setState({
    sessions: [aSession({ id: FIXTURE_SESSION })],
    sessionPhaseRuns: {
      [FIXTURE_SESSION]: [
        anAgent({ id: FIXTURE_ROOT, sessionId: FIXTURE_SESSION, kind: 'auto' }),
        anAgent({
          id: FIRST,
          sessionId: FIXTURE_SESSION,
          kind: 'implementer',
          parentAgentId: FIXTURE_ROOT,
        }),
        anAgent({
          id: SECOND,
          sessionId: FIXTURE_SESSION,
          kind: 'docs',
          parentAgentId: FIXTURE_ROOT,
        }),
      ],
    },
    autoTreeViews: {
      [FIXTURE_SESSION]: [
        aView({
          delegations: [
            aDelegation({ key: 'first', role: 'implementer', state: 'running' }),
            aDelegation({ key: 'second', role: 'docs', state: 'running' }),
          ],
        }),
      ],
    },
    agentTurnState: Object.fromEntries(
      live.map((id) => [
        id,
        {
          kind: 'running',
          runId: brandId<ProviderRunId>({ value: `run-${id}` }),
          startedAt: AT,
        } as const,
      ]),
    ),
  });
};

beforeEach(async () => {
  await resetStoryStore();
});

type AskParams = {
  readonly agentId: AgentId;
};

const askOf = ({ agentId }: AskParams) => {
  const facts = AGENT_KIND.facts({
    state: useAppStore.getState(),
    target: { kind: 'agent', sessionId: FIXTURE_SESSION, agentId },
  });
  if (facts === null) {
    throw new Error('no facts');
  }
  return resolveActions({ definitions: AGENT_KIND.actions, facts }).find(
    (action) => action.id === 'agent.delete',
  )?.confirm;
};

describe('the question before an agent is deleted', () => {
  it('says on a run that every agent of it stops, and that the chat is gone', () => {
    seed({ live: [FIXTURE_ROOT, FIRST, SECOND] });

    expect(askOf({ agentId: FIXTURE_ROOT })).toMatchObject({
      title: 'Delete this run?',
      description: "Its chat goes and can't be brought back.",
      notes: ['3 agents stop first.'],
      stays: 'Branches and commits',
    });
  });

  it('leaves the stop out on a run at rest', () => {
    seed({ live: [] });

    expect(askOf({ agentId: FIXTURE_ROOT })?.notes).toBeUndefined();
  });

  it('names a single agent, and says it stops first while it works', () => {
    seed({ live: [FIRST] });

    expect(askOf({ agentId: FIRST })).toMatchObject({
      title: 'Delete the Implementer?',
      notes: ['It stops first.'],
      stays: 'Its commits',
    });
  });

  it('reads as a sentence for a role that is not a person word', () => {
    seed({ live: [] });

    expect(askOf({ agentId: SECOND })?.title).toBe('Delete the Docs agent?');
  });
});
