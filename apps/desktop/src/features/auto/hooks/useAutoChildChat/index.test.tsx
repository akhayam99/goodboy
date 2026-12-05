// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { brandId, type IsoDateTime, type ProviderRunId, type TurnEvent } from '@goodboy/types';
import { anAgent, aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { dueInsertionsOf } from '../../../chat/components/ChatView/dueInsertionsOf';
import type { AutoTreeOfAgent } from '../../autoTreeOfAgent';
import { aDelegation, aView, FIXTURE_NOW } from '../../testing/autoViewFixtures';
import { useAutoChildChat } from './index';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
});

const SETTLED_AT = FIXTURE_NOW + 60_000;
const DELIVERED_AT = FIXTURE_NOW;
const FOLLOW_UP_AT = FIXTURE_NOW + 20_000;

const END_KEY_PREFIX = 'auto-child-end-';

const RUN = brandId<ProviderRunId>({ value: 'run-1' });

type AtParams = {
  readonly ms: number;
};

const at = ({ ms }: AtParams) => brandId<IsoDateTime>({ value: new Date(ms).toISOString() });

const deliveredRun = (): ReadonlyArray<TurnEvent> => [
  {
    kind: 'user_text',
    runId: RUN,
    text: 'work for scout',
    deliveredBy: 'auto',
    at: at({ ms: DELIVERED_AT }),
  },
  { kind: 'assistant_text', runId: RUN, delta: 'Done.', at: at({ ms: DELIVERED_AT + 1_000 }) },
];

const followUp = (): ReadonlyArray<TurnEvent> => [
  { kind: 'user_text', runId: RUN, text: 'Keep going', at: at({ ms: FOLLOW_UP_AT }) },
];

type ChatParams = {
  readonly state: 'running' | 'settled';
  readonly events: ReadonlyArray<TurnEvent>;
};

const chatOf = ({ state, events }: ChatParams) => {
  const delegation = {
    ...aDelegation({
      key: 'scout',
      role: 'scout',
      state,
      outcome: state === 'settled' ? 'failed' : null,
    }),
    settledAt: state === 'settled' ? SETTLED_AT : null,
  };
  const agent = anAgent({ id: delegation.childAgentId });
  useAppStore.setState({ transcripts: { [agent.id]: events } });
  const tree: AutoTreeOfAgent = {
    kind: 'child',
    view: aView({ phase: 'waiting', delegations: [delegation] }),
    delegation,
  };
  const { result } = renderHook(() => useAutoChildChat({ session: aSession(), agent, tree }));
  return result.current.insertions ?? [];
};

const endOf = (params: ChatParams) =>
  chatOf(params).find((insertion) => insertion.key.startsWith(END_KEY_PREFIX));

describe('useAutoChildChat', () => {
  it('keeps the end of an attempt at the tail while nothing follows the delegated run', () => {
    expect(endOf({ state: 'running', events: deliveredRun() })?.beforeMs).toBeNull();
    expect(endOf({ state: 'settled', events: deliveredRun() })?.beforeMs).toBeNull();
  });

  it('seats the end of an attempt exactly at the message sent after it, settled or not', () => {
    const events = [...deliveredRun(), ...followUp()];

    expect(endOf({ state: 'running', events })?.beforeMs).toBe(FOLLOW_UP_AT);
    expect(endOf({ state: 'settled', events })?.beforeMs).toBe(FOLLOW_UP_AT);
  });

  it('draws the end before a later turn and under its own turns', () => {
    const events = [...deliveredRun(), ...followUp()];
    const insertions = chatOf({ state: 'settled', events });
    const dueAt = ({ atMs }: { readonly atMs: number }) =>
      dueInsertionsOf({ insertions, placed: new Set<string>(), beforeMs: atMs }).map(
        (insertion) => insertion.key,
      );

    expect(dueAt({ atMs: FOLLOW_UP_AT }).some((key) => key.startsWith(END_KEY_PREFIX))).toBe(true);
    expect(
      dueAt({ atMs: FOLLOW_UP_AT - 5_000 }).some((key) => key.startsWith(END_KEY_PREFIX)),
    ).toBe(false);
  });
});
