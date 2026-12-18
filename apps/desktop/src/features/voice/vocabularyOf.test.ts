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
import { MAX_VOCABULARY_NAMES, MAX_VOCABULARY_WORDS, vocabularyOf } from './vocabularyOf';
import { VOICE_VERBS } from './voiceVerbs';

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
  it('puts the command verbs of both languages first, then projects, then session goals', () => {
    const words = vocabularyOf({
      state: stateOf({ projects: ['ledger-core', 'notify-relay'], goals: ['Fix the rounding'] }),
    });
    expect(words.slice(0, VOICE_VERBS.length)).toEqual(VOICE_VERBS);
    expect(words.slice(VOICE_VERBS.length, VOICE_VERBS.length + 2)).toEqual([
      'ledger-core',
      'notify-relay',
    ]);
    expect(words.indexOf('Fix the rounding')).toBeGreaterThan(words.indexOf('notify-relay'));
    expect(words).toContain('mergia');
    expect(words).toContain('merge');
    expect(words).toContain('pull request');
  });

  it('adds the branches of the sessions and the agent roles right after the projects', () => {
    const session = aSession({ workspaceId: WORKSPACE, goal: 'Fix the rounding' });
    const state: AppStore = {
      ...stateOf({ projects: ['ledger-core'] }),
      sessions: [session],
      sessionPhaseRuns: {
        [session.id]: [anAgent({ sessionId: session.id, branch: 'fix-ledger-sync' })],
      },
    };
    const words = vocabularyOf({ state });
    const from = VOICE_VERBS.length;
    expect(words.slice(from, from + 2)).toEqual(['ledger-core', 'fix-ledger-sync']);
    expect(words).toContain('planner');
    expect(words.indexOf('planner')).toBeLessThan(words.indexOf('Fix the rounding'));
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

  it('caps the names, keeps the verbs and stays inside the word cap', () => {
    const projects = Array.from({ length: 200 }, (_, index) => `project-${index}`);
    const words = vocabularyOf({ state: stateOf({ projects }) });
    expect(words.length).toBeLessThanOrEqual(MAX_VOCABULARY_WORDS);
    expect(words.slice(0, VOICE_VERBS.length)).toEqual(VOICE_VERBS);
    const named = words.filter((word) => word.startsWith('project-'));
    expect(named.length).toBeLessThanOrEqual(MAX_VOCABULARY_NAMES);
    expect(named[0]).toBe('project-0');
  });

  it('lists a word once', () => {
    const words = vocabularyOf({ state: stateOf({ projects: ['merge', 'deploy'] }) });
    expect(words.filter((word) => word === 'merge')).toHaveLength(1);
  });
});
