// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());

import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type AgentId, type OpenQuestion } from '@goodboy/types';
import { aProject, aSession, aWorkspace } from '@goodboy/types/testing';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../store/storyHarness';
import { aPlannerQuestion } from '../../../test/planDrawerFixtures';
import { aPlan, PLAN_FIXTURE_SESSION } from '../../../test/planFixtures';
import { useSessionSuggestions } from '.';

const WORKSPACE = aWorkspace({ name: 'Harborline', slug: 'harborline' });
const SESSION = aSession({ id: PLAN_FIXTURE_SESSION, workspaceId: WORKSPACE.id });
const IMPLEMENTER = brandId<AgentId>({ value: 'agent-implementer' });

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

const kindsWith = async ({ question }: { readonly question: OpenQuestion }) => {
  useAppStore.setState({
    workspaces: [WORKSPACE],
    currentWorkspaceId: WORKSPACE.id,
    projects: [aProject({ workspaceId: WORKSPACE.id, name: 'ledger-core' })],
    sessions: [SESSION],
    sessionPlans: { [SESSION.id]: [aPlan()] },
    sessionOpenQuestions: { [SESSION.id]: [question] },
  });
  const { result } = renderHook(() => useSessionSuggestions({ session: SESSION }));
  await act(async () => undefined);
  return result.current.map((suggestion) => suggestion.kind);
};

describe('the next step of a ready plan', () => {
  it('stays while another agent waits for an answer', async () => {
    const question = aPlannerQuestion({ createdByAgentId: IMPLEMENTER });

    expect(await kindsWith({ question })).toContain('plan-ready');
  });

  it('waits while the planner of that plan asks', async () => {
    expect(await kindsWith({ question: aPlannerQuestion() })).not.toContain('plan-ready');
  });
});
