// @vitest-environment node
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
import type { AutoDelegation } from '@goodboy/db';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { aDelegation, aView, FIXTURE_NOW, FIXTURE_SESSION } from '../testing/autoViewFixtures';
import { turnAgentsOf } from './turnAgentsOf';

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

type SpawnParams = {
  readonly key: string;
  readonly at: number;
  readonly state?: AutoDelegation['state'];
  readonly batch?: string;
  readonly childOf?: string;
};

const spawn = ({ key, at, state = 'running', batch = 'batch-1', childOf }: SpawnParams) => {
  const base = aDelegation({ key, role: 'implementer', state, batch });
  return {
    ...base,
    childAgentId:
      childOf === undefined
        ? base.childAgentId
        : aDelegation({ key: childOf, role: 'x', state }).childAgentId,
    createdAt: FIXTURE_NOW + at,
  };
};

const keysOf = ({ turns }: { readonly turns: ReturnType<typeof turnAgentsOf> }) =>
  turns.map((turn) => turn.delegations.map((delegation) => delegation.id));

describe('turnAgentsOf', () => {
  it('puts spawn, read and spawn in one Lead turn into one group', () => {
    const view = aView({
      phase: 'waiting',
      delegations: [
        spawn({ key: 'scout', at: 100, state: 'settled', batch: 'batch-1' }),
        spawn({ key: 'planner', at: 900, batch: 'batch-2' }),
      ],
    });

    const turns = turnAgentsOf({ view });

    expect(turns).toHaveLength(1);
    expect(turns[0]?.delegations).toHaveLength(2);
    expect(turns[0]?.beforeMs).toBe(FIXTURE_NOW + 100);
  });

  it('starts a new group at the next user message', () => {
    const view = aView({
      phase: 'waiting',
      askTimes: [FIXTURE_NOW + 500],
      delegations: [
        spawn({ key: 'scout', at: 100 }),
        spawn({ key: 'planner', at: 700, batch: 'batch-2' }),
      ],
    });

    const turns = turnAgentsOf({ view });

    expect(turns).toHaveLength(2);
    expect(turns.map((turn) => turn.beforeMs)).toEqual([FIXTURE_NOW + 100, FIXTURE_NOW + 700]);
    expect(new Set(turns.map((turn) => turn.key)).size).toBe(2);
  });

  it('cuts a turn at a message the Lead read and at a pending note', () => {
    const view = aView({
      delegations: [
        spawn({ key: 'a', at: 100 }),
        spawn({ key: 'b', at: 400 }),
        spawn({ key: 'c', at: 800 }),
      ],
      pendingMessages: [
        {
          rowId: 'row-1',
          createdAt: FIXTURE_NOW + 300,
          text: 'Use Harborline',
          images: [],
          noteText: 'Use Harborline',
        },
      ],
    });

    const read = {
      ...view,
      readMessages: [{ rowId: 'row-2', createdAt: FIXTURE_NOW + 600, text: 'Skip Acme', turn: 1 }],
    };

    expect(turnAgentsOf({ view: read }).map((turn) => turn.delegations.length)).toEqual([1, 1, 1]);
  });

  it('shows the same child once, with its latest state, where it first spawned', () => {
    const first = spawn({ key: 'first', at: 100, state: 'settled', childOf: 'implementer' });
    const second = spawn({
      key: 'second',
      at: 600,
      state: 'running',
      batch: 'batch-2',
      childOf: 'implementer',
    });
    const view = aView({
      phase: 'waiting',
      askTimes: [FIXTURE_NOW + 300],
      delegations: [first, second],
    });

    const turns = turnAgentsOf({ view });

    expect(turns).toHaveLength(1);
    expect(turns[0]?.delegations.map((delegation) => delegation.id)).toEqual([second.id]);
    expect(turns[0]?.beforeMs).toBe(FIXTURE_NOW + 100);
    expect([...(turns[0]?.spawnedIds ?? [])].sort()).toEqual([first.id, second.id].sort());
  });

  it('orders agents by spawn, not by input order or state', () => {
    const view = aView({
      delegations: [
        spawn({ key: 'tester', at: 300, state: 'settled' }),
        spawn({ key: 'scout', at: 100 }),
        spawn({ key: 'planner', at: 200, state: 'accepted' }),
      ],
    });

    expect(keysOf({ turns: turnAgentsOf({ view }) })).toEqual([
      ['delegation-scout', 'delegation-planner', 'delegation-tester'],
    ]);
  });

  it('leaves adopted delegations out', () => {
    const adopted = { ...spawn({ key: 'adopted', at: 100 }), isAdopted: true };
    const view = aView({ delegations: [adopted, spawn({ key: 'scout', at: 200 })] });

    expect(keysOf({ turns: turnAgentsOf({ view }) })).toEqual([['delegation-scout']]);
  });

  it('reads the view the real store holds', () => {
    const view = aView({
      phase: 'waiting',
      askTimes: [FIXTURE_NOW + 500],
      delegations: [
        spawn({ key: 'scout', at: 100 }),
        spawn({ key: 'planner', at: 200, batch: 'batch-2' }),
        spawn({ key: 'tester', at: 700, batch: 'batch-3' }),
      ],
    });
    store.setState({ autoTreeViews: { [FIXTURE_SESSION]: [view] } });

    const stored = store.getState().autoTreeViews[FIXTURE_SESSION]?.[0];

    expect(stored === undefined ? [] : keysOf({ turns: turnAgentsOf({ view: stored }) })).toEqual([
      ['delegation-scout', 'delegation-planner'],
      ['delegation-tester'],
    ]);
  });
});
