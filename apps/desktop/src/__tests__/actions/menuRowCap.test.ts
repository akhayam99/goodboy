// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MenuEntry } from '@goodboy/ui';
import { brandId, type SessionId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import { bindTarget } from '../../features/actions/registry';
import { resolveActions } from '../../features/actions/resolveActions';
import { toMenuEntries } from '../../features/actions/toMenuEntries';
import { PORT_KIND } from '../../features/actions/kinds/port';
import type { ActionEnv, ObjectTarget } from '../../features/actions/types';
import { AGENT, SESSION, seedActionState } from '../helpers/actionFixtures';
import { AGENT_STATES } from '../helpers/agentMenuStates';
import { PORT_ROW_STATES } from '../helpers/rowMenuStates';
import { SESSION_STATES } from '../helpers/sessionMenuStates';

const MAX_MENU_ROWS = 6;

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

const env: ActionEnv = {
  getState: () => useAppStore.getState(),
  showToast: () => undefined,
  copyText: async () => undefined,
  origin: 'menu',
  anchorKey: null,
  viewing: null,
};

type DrawParams = {
  readonly actions: Parameters<typeof toMenuEntries>[0]['actions'];
};

const drawn = ({ actions }: DrawParams): ReadonlyArray<MenuEntry> =>
  toMenuEntries({ actions, env, run: async () => undefined });

const isFlat = ({ entries }: { readonly entries: ReadonlyArray<MenuEntry> }): boolean =>
  entries.every((entry) => entry.kind !== 'item' || entry.children === undefined);

const SESSION_TARGET: ObjectTarget = { kind: 'session', sessionId: SESSION };
const OTHER_SESSION = brandId<SessionId>({ value: 'session-beside' });
const AGENT_TARGET: ObjectTarget = { kind: 'agent', sessionId: SESSION, agentId: AGENT };

describe('one menu list per object kind holds six rows at most, in every state', () => {
  it.each(SESSION_STATES.filter(([, value]) => value !== null))('session, %s', (_state, value) => {
    if (value === null) {
      return;
    }
    seedActionState({ useAppStore, seed: value });
    const actions = bindTarget({
      state: useAppStore.getState(),
      target: SESSION_TARGET,
    })?.resolve();
    const entries = drawn({ actions: actions ?? [] });

    expect(entries.filter((entry) => entry.kind === 'item').length).toBeLessThanOrEqual(
      MAX_MENU_ROWS,
    );
    expect(isFlat({ entries })).toBe(true);
  });

  it('a running session beside another one keeps Open beside, six rows in all', () => {
    const running = SESSION_STATES.find(([state]) => state === 'running')?.[1] ?? null;
    if (running === null) {
      throw new Error('the running state is gone');
    }
    seedActionState({ useAppStore, seed: running });
    useAppStore.setState({ currentSessionId: OTHER_SESSION });
    const actions = bindTarget({
      state: useAppStore.getState(),
      target: SESSION_TARGET,
    })?.resolve();
    const labels = drawn({ actions: actions ?? [] }).flatMap((entry) =>
      entry.kind === 'item' ? [entry.label] : [],
    );

    expect(labels).toHaveLength(MAX_MENU_ROWS);
    expect(labels).toContain('Open beside');
    expect(labels).toContain('Stop all running agents (1)');
  });

  it.each(AGENT_STATES)('agent, %s', (_state, value) => {
    seedActionState({ useAppStore, seed: value });
    const actions = bindTarget({ state: useAppStore.getState(), target: AGENT_TARGET })?.resolve();
    const entries = drawn({ actions: actions ?? [] });

    expect(entries.filter((entry) => entry.kind === 'item').length).toBeLessThanOrEqual(
      MAX_MENU_ROWS,
    );
    expect(isFlat({ entries })).toBe(true);
  });

  it.each(PORT_ROW_STATES)('port, %s', (_state, facts) => {
    const entries = drawn({ actions: resolveActions({ definitions: PORT_KIND.actions, facts }) });

    expect(entries.filter((entry) => entry.kind === 'item').length).toBeLessThanOrEqual(
      MAX_MENU_ROWS,
    );
    expect(isFlat({ entries })).toBe(true);
  });
});
