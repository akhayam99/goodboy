// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MenuEntry } from '@goodboy/ui';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import { EMPTY_DRAWER_GRID } from '../../store/slices/drawer/state';
import { bindTarget } from '../../features/actions/registry';
import { toMenuEntries } from '../../features/actions/toMenuEntries';
import type { ActionEnv, ActionViewing, ObjectTarget } from '../../features/actions/types';
import { SESSION, seedActionState, type ActionSeed } from '../helpers/actionFixtures';
import { SESSION_MENU_ROWS, SESSION_STATES } from '../helpers/sessionMenuStates';

type StateParams = {
  readonly state: string;
};

type DrawParams = {
  readonly viewing?: ActionViewing | null;
};

type LabelParams = {
  readonly entries: ReadonlyArray<MenuEntry>;
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

const SESSION_TARGET: ObjectTarget = { kind: 'session', sessionId: SESSION };

const env: ActionEnv = {
  getState: () => useAppStore.getState(),
  showToast: () => undefined,
  copyText: async () => undefined,
  origin: 'menu',
  anchorKey: null,
  viewing: null,
};

const seedState = ({ state }: StateParams): void => {
  const value: ActionSeed | null = SESSION_STATES.find(([name]) => name === state)?.[1] ?? null;
  if (value !== null) {
    seedActionState({ useAppStore, seed: value });
  }
};

const resolved = ({ viewing = null }: DrawParams) =>
  bindTarget({ state: useAppStore.getState(), target: SESSION_TARGET })?.resolve({ viewing }) ?? [];

const drawn = ({ viewing = null }: DrawParams): ReadonlyArray<MenuEntry> =>
  toMenuEntries({ actions: resolved({ viewing }), env, run: async () => undefined });

const labelsOf = ({ entries }: LabelParams): ReadonlyArray<string> =>
  entries.flatMap((entry) => (entry.kind === 'item' ? [entry.label] : []));

describe('the right click list of a session', () => {
  it.each(SESSION_MENU_ROWS)('is an explicit list when %s', (state, rows) => {
    seedState({ state });

    expect(labelsOf({ entries: drawn({}) })).toEqual(rows);
  });

  it('keeps every other verb in the palette, still resolved for Search or run', () => {
    seedState({ state: 'needs you, with a pull request' });
    const labels = labelsOf({ entries: drawn({}) });

    for (const hidden of [
      'Open',
      'Copy',
      'Mark as unread',
      'Start…',
      'Link a task',
      'Set limit…',
      'Ask about this session',
      'Refresh session',
    ]) {
      expect(labels).not.toContain(hidden);
    }
    expect(resolved({}).map((action) => action.id)).toEqual(
      expect.arrayContaining([
        'session.open',
        'session.spend',
        'session.ask',
        'session.refresh',
        'session.startRun',
      ]),
    );
  });

  it.each(SESSION_MENU_ROWS)('draws at most six rows and no submenu when %s', (state) => {
    seedState({ state });
    const entries = drawn({});

    expect(labelsOf({ entries }).length).toBeLessThanOrEqual(6);
    expect(entries.every((entry) => entry.kind !== 'item' || entry.children === undefined)).toBe(
      true,
    );
  });

  it.each([
    { name: 'a second session', other: { kind: 'leaf', id: 'session-notify-relay' } },
    { name: 'a tool', other: { kind: 'tool', key: 'browser' } },
  ] as const)('offers Move with the places that work beside $name', ({ other }) => {
    seedState({ state: 'needs you, with a pull request' });
    const workspaceId = useAppStore.getState().currentWorkspaceId;
    if (workspaceId === null) {
      throw new Error('the seed opens a workspace');
    }
    useAppStore.setState({
      currentSessionId: SESSION,
      appStudio: null,
      drawerGrid: { ...EMPTY_DRAWER_GRID, stage: { keys: ['browser'] } },
      shellStage: {
        [workspaceId]: {
          kind: 'split',
          axis: 'row',
          weights: [0.5, 0.5],
          children: [{ kind: 'leaf', id: SESSION }, other],
        },
      },
    });

    const entries = drawn({});
    const move = entries.find((entry) => entry.kind === 'item' && entry.label === 'Move');
    const places = move?.kind === 'item' ? (move.choices ?? []) : [];

    expect(places.map((place) => place.label)).toEqual(['Right']);
    expect(labelsOf({ entries })).not.toContain('Open beside');
    expect(labelsOf({ entries }).length).toBeLessThanOrEqual(6);
  });
});
