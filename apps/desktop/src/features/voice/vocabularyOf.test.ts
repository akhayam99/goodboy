// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { aProject, aSession, nextWorkspaceId } from '@goodboy/types/testing';
import { useAppStore } from '../../store/store';
import type { AppStore } from '../../store/store';
import { MAX_VOCABULARY_NAMES, MAX_VOCABULARY_WORDS, vocabularyOf } from './vocabularyOf';
import { VOICE_VERBS } from './voiceVerbs';

const WORKSPACE = nextWorkspaceId();
const OTHER = nextWorkspaceId();

type StateParams = {
  readonly projects: ReadonlyArray<string>;
  readonly goals?: ReadonlyArray<string>;
};

const stateOf = ({ projects, goals = [] }: StateParams): AppStore => ({
  ...useAppStore.getInitialState(),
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
    expect(words.slice(VOICE_VERBS.length, VOICE_VERBS.length + 3)).toEqual([
      'ledger-core',
      'notify-relay',
      'Fix the rounding',
    ]);
    expect(words).toContain('mergia');
    expect(words).toContain('merge');
    expect(words).toContain('pull request');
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
