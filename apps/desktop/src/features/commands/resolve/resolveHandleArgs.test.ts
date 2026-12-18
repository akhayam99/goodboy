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
import { createHandleTable } from '@goodboy/core/voice';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  northwindFixture,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import type { ArgKind } from '../argKind';
import type { RawArg } from '../rawArgs';
import type { ResolvedValue } from '../resolvedArgs';
import { resolveSpokenArgs } from './resolveSpokenArgs';

let store: StoryStore;
let fx: ReturnType<typeof northwindFixture>;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  fx = northwindFixture();
  store.setState(fx.state);
});

const handlesOf = () => createHandleTable<ResolvedValue>({ isSame: ({ a, b }) => a === b });

type Ask = {
  readonly kind: ArgKind;
  readonly raw: RawArg;
  readonly handles?: ReturnType<typeof handlesOf>;
};

const ask = ({ kind, raw, handles }: Ask) =>
  resolveSpokenArgs({
    schema: { target: { kind } },
    raw: { target: raw },
    picked: {},
    outcomes: [],
    screen: { sessionId: null },
    risk: 'read',
    state: store.getState(),
    ...(handles === undefined ? {} : { handles }),
  });

describe('a handle in place of spoken words', () => {
  it('resolves to the id the look tool named, without matching any title', async () => {
    const handles = handlesOf();
    const handle = handles.handleOf({ kind: 'session', value: fx.s2.id });

    const result = await ask({ kind: 'session', raw: { handle }, handles });

    expect(handle).toBe('s1');
    expect(result).toEqual({ kind: 'resolved', args: { target: fx.s2.id } });
  });

  it('resolves a pull request handle to its repo and number', async () => {
    const handles = handlesOf();
    const value = { repo: 'northwind/payments-api', number: 41 };
    const handle = handles.handleOf({ kind: 'pullRequest', value });

    const result = await ask({ kind: 'pullRequest', raw: { handle }, handles });

    expect(handle).toBe('pr1');
    expect(result).toEqual({ kind: 'resolved', args: { target: value } });
  });

  it('refuses a handle nobody was given', async () => {
    const result = await ask({ kind: 'session', raw: { handle: 's7' }, handles: handlesOf() });

    expect(result.kind).toBe('notFound');
  });

  it('refuses a handle when there is no table for the phrase', async () => {
    const result = await ask({ kind: 'session', raw: { handle: 's1' } });

    expect(result.kind).toBe('notFound');
  });

  it('refuses a handle of another kind than the arg', async () => {
    const handles = handlesOf();
    const handle = handles.handleOf({ kind: 'session', value: fx.s1.id });

    const result = await ask({ kind: 'project', raw: { handle }, handles });

    expect(result.kind).toBe('notFound');
  });

  it('refuses a handle for a text arg', async () => {
    const handles = handlesOf();
    const handle = handles.handleOf({ kind: 'session', value: fx.s1.id });

    const result = await ask({ kind: 'text', raw: { handle }, handles });

    expect(result.kind).toBe('notFound');
  });
});
