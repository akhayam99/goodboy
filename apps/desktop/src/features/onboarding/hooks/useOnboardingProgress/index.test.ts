import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OnboardingStepId } from '../../onboardingSettings';

let completed: ReadonlyArray<OnboardingStepId> = [];
let wizardState = 'later';

type Store = {
  readonly currentWorkspaceId: string;
  readonly providers: ReadonlyArray<{ readonly id: string; readonly connection: string }>;
  readonly projects: ReadonlyArray<{ readonly workspaceId: string }>;
  readonly sessionPhaseRuns: Readonly<Record<string, ReadonlyArray<{ readonly status: string }>>>;
  readonly agentTurnState: Readonly<Record<string, string>>;
};

let store: Store = {
  currentWorkspaceId: 'w1',
  providers: [],
  projects: [],
  sessionPhaseRuns: {},
  agentTurnState: {},
};

const { markStepComplete } = vi.hoisted(() => ({ markStepComplete: vi.fn() }));

vi.mock('../../onboardingSettings', () => ({
  ONBOARDING_PROGRESS_EVENT: 'goodboy:onboarding-progress',
  getCompleted: () => completed,
  getWizardState: () => wizardState,
  isFinished: () => false,
  markStepComplete,
}));

vi.mock('../../../../store', () => ({
  useAppStore: (selector: (state: Store) => unknown) => selector(store),
  useWorkspaces: () => [{ id: 'w1' }],
}));

import { useOnboardingProgress } from './index';

const EMPTY = { ...store };
const CLAUDE = [{ id: 'anthropic', connection: 'connected' }];
const PROJECT = [{ workspaceId: 'w1' }];

const reset = () => {
  completed = [];
  wizardState = 'later';
  store = { ...EMPTY };
  markStepComplete.mockReset();
};

const read = () => renderHook(() => useOnboardingProgress()).result.current;

describe('where setup stopped', () => {
  beforeEach(reset);
  afterEach(reset);

  it('follows what is missing: the agent, the code, the first task', () => {
    expect(read()).toMatchObject({ stoppedAt: 'agents', agentName: null });
    store = { ...EMPTY, providers: CLAUDE };
    expect(read()).toMatchObject({ stoppedAt: 'workspace', agentName: 'Claude' });
    store = { ...EMPTY, providers: CLAUDE, projects: PROJECT };
    expect(read().stoppedAt).toBe('first-session');
  });

  it('stops nowhere once setup is done or a task has finished', () => {
    store = { ...EMPTY, providers: CLAUDE, projects: PROJECT };
    completed = ['first-session'];
    expect(read().stoppedAt).toBeNull();
    completed = [];
    wizardState = 'done';
    expect(read().stoppedAt).toBeNull();
  });

  it('remembers the first task when an agent finishes one', () => {
    store = {
      ...EMPTY,
      providers: CLAUDE,
      projects: PROJECT,
      sessionPhaseRuns: { s1: [{ status: 'completed' }] },
    };
    expect(read().stoppedAt).toBeNull();
    expect(markStepComplete).toHaveBeenCalledExactlyOnceWith('first-session');
  });
});
