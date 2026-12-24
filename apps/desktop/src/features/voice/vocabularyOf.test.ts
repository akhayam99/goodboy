vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../store/storyHarness')).dbModuleMock());
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, describe, expect, it, vi } from 'vitest';
import { aProject, aSession, anAgent, nextWorkspaceId } from '@goodboy/types/testing';
import { STORE_IMPORT_TIMEOUT_MS, importStore, type StoryStore } from '../../store/storyHarness';
import type { AppStore } from '../../store/store';
import { MAX_VOCABULARY_NAMES, vocabularyOf } from './vocabularyOf';

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const WORKSPACE = nextWorkspaceId();
const OTHER = nextWorkspaceId();

type StateParams = {
  readonly projects: ReadonlyArray<string>;
  readonly goals?: ReadonlyArray<string>;
};

const stateOf = ({ projects, goals = [] }: StateParams): AppStore => ({
  ...store.getInitialState(),
  currentWorkspaceId: WORKSPACE,
  projects: projects.map((name) => aProject({ workspaceId: WORKSPACE, name })),
  sessions: goals.map((goal) => aSession({ workspaceId: WORKSPACE, goal })),
});

describe('vocabularyOf', () => {
  it('lists the projects first, then the session goals, and no command word', () => {
    const words = vocabularyOf({
      state: stateOf({ projects: ['ledger-core', 'notify-relay'], goals: ['Fix the rounding'] }),
    });
    expect(words.slice(0, 2)).toEqual(['ledger-core', 'notify-relay']);
    expect(words.indexOf('Fix the rounding')).toBeGreaterThan(words.indexOf('notify-relay'));
    expect(words).not.toContain('mergia');
    expect(words).not.toContain('merge');
    expect(words).not.toContain('open the calendar');
  });

  it('adds the branches and the titles of the sessions and the agent roles after the projects', () => {
    const session = aSession({ workspaceId: WORKSPACE, goal: 'Fix the rounding' });
    const state: AppStore = {
      ...stateOf({ projects: ['ledger-core'] }),
      sessions: [session],
      sessionPhaseRuns: {
        [session.id]: [anAgent({ sessionId: session.id, branch: 'fix-ledger-sync' })],
      },
    };
    const words = vocabularyOf({ state });
    expect(words.slice(0, 2)).toEqual(['ledger-core', 'fix-ledger-sync']);
    expect(words).toContain('planner');
    expect(words).toContain('Fix the rounding');
  });

  it('ignores the projects of another workspace', () => {
    const state: AppStore = {
      ...stateOf({ projects: [] }),
      projects: [
        aProject({ workspaceId: WORKSPACE, name: 'ledger-core' }),
        aProject({ workspaceId: OTHER, name: 'Northwind' }),
      ],
    };
    const words = vocabularyOf({ state });
    expect(words).toContain('ledger-core');
    expect(words).not.toContain('Northwind');
  });

  it('caps the names', () => {
    const projects = Array.from({ length: 200 }, (_, index) => `project-${index}`);
    const words = vocabularyOf({ state: stateOf({ projects }) });
    expect(words.length).toBeLessThanOrEqual(MAX_VOCABULARY_NAMES);
    expect(words[0]).toBe('project-0');
  });

  it('lists a word once', () => {
    const words = vocabularyOf({
      state: stateOf({ projects: ['ledger-core'], goals: ['ledger-core'] }),
    });
    expect(words.filter((word) => word === 'ledger-core')).toHaveLength(1);
  });
});
