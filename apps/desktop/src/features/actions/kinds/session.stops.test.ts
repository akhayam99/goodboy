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
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { aWorkflowRun } from '@goodboy/types/testing';
import { brandedId } from '../../history/testing/brandedId';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStorySession,
  buildStoryWorkspace,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { RUN_AUTONOMY_OPTIONS } from '../../workflows/runAutonomy';
import { resolveActions } from '../resolveActions';
import { SESSION_KIND } from './session';
import { WORKFLOW_RUN_KIND, type WorkflowRunFacts } from './workflowRun';

let useAppStore: StoryStore;

const WORKSPACE_ID = brandedId<WorkspaceId>({ value: 'workspace-harborline' });
const SESSION_ID = brandedId<SessionId>({ value: 'session-harborline' });
const TARGET = { kind: 'session', sessionId: SESSION_ID } as const;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    workspaces: [buildStoryWorkspace({ id: WORKSPACE_ID })],
    currentWorkspaceId: WORKSPACE_ID,
    sessions: [
      buildStorySession({ id: SESSION_ID, workspaceId: WORKSPACE_ID, goal: 'Retry payments' }),
    ],
  });
});

const sessionLabels = (): ReadonlyArray<string> => {
  const facts = SESSION_KIND.facts({ state: useAppStore.getState(), target: TARGET });
  if (facts === null) {
    throw new Error('no facts');
  }
  return resolveActions({ definitions: SESSION_KIND.actions, facts }).map((action) =>
    String(action.label),
  );
};

describe('the one Stops setting', () => {
  it('offers no two-valued toggle on a session, whatever its state', () => {
    const labels = sessionLabels();

    expect(labels).not.toContain('Start next steps without asking');
    expect(labels).not.toContain('Ask before starting each step');
  });

  it('names the live run setting Stops, with the three values the chip shows', () => {
    const action = WORKFLOW_RUN_KIND.actions.find(
      (candidate) => candidate.id === 'workflowRun.autonomy',
    );

    expect(action?.label).toBe('Stops');
    expect(RUN_AUTONOMY_OPTIONS.map((option) => option.label)).toEqual([
      'Every step',
      'After the plan',
      'Never',
    ]);
  });

  it('offers the three Stops values from the palette and marks the one the run holds', () => {
    const action = WORKFLOW_RUN_KIND.actions.find(
      (candidate) => candidate.id === 'workflowRun.autonomy',
    );
    const facts: WorkflowRunFacts = {
      run: aWorkflowRun(),
      sessionId: SESSION_ID,
      name: 'Retry payments',
      state: 'running',
      isClosable: false,
      hasArchiveEffects: false,
      openQuestionId: null,
      stoppedAgentId: null,
      isOperatorStopped: false,
      readyAgentId: null,
      readyStepName: null,
      hasChanges: false,
      canPause: true,
      canResume: false,
      hasStepRouting: false,
      canSaveAsPreset: false,
      summary: '',
      skipStep: null,
      autonomy: 'plan',
      stepAgentId: null,
    };

    const choices = action?.choices?.({ facts }) ?? [];

    expect(choices.map((choice) => choice.label)).toEqual([
      'Every step',
      'After the plan',
      'Never',
    ]);
    expect(
      choices.filter((choice) => choice.isCurrent === true).map((choice) => choice.id),
    ).toEqual(['plan']);
  });
});
