// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { brandId, type AgentId } from '@goodboy/types';
import { aSession, aWorkspace, anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { registerTreeRetryPort, type TreeRetryPort } from '../treeRetryPort';
import { LeadChatUnderTest } from '../testing/LeadChatUnderTest';
import { FIXTURE_SESSION, aView } from '../testing/autoViewFixtures';

let useAppStore: StoryStore;

const WORKSPACE = aWorkspace({ name: 'Harborline' });
const ROOT = anAgent({ id: brandId<AgentId>({ value: 'agent-auto' }) });

const blockedView = (reasons: ReadonlyArray<string> | null): AutoTreeView => {
  const base = aView({ phase: 'blocked' });
  return {
    ...base,
    tree: {
      ...base.tree,
      blockedReason:
        'The Lead kept trying to start agents and was refused: it named a role that does not exist. Retry to let it choose again, or tell it what to change.',
    },
    breaker: reasons === null ? null : { reasons },
  };
};

const renderDock = (view: AutoTreeView) => {
  useAppStore.setState({
    sessions: [aSession({ id: FIXTURE_SESSION, workspaceId: WORKSPACE.id })],
    autoTreeViews: { [FIXTURE_SESSION]: [view] },
    loadAutoTrees: async () => undefined,
  });
  return render(<LeadChatUnderTest view={view} rootAgent={ROOT} onOpenArtifact={vi.fn()} />);
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
  registerTreeRetryPort({ port: null });
});

describe('the loop breaker in the chat', () => {
  it('says nothing started and names each reason in plain words', () => {
    renderDock(
      blockedView([
        'it named a role that does not exist',
        "it didn't say which folder, or that folder isn't usable",
      ]),
    );

    screen.getByRole('group', { name: 'No agent could start. Try again?' });
    screen.getByText('It named a role that does not exist.');
    screen.getByText("It didn't say which folder, or that folder isn't usable.");
    expect(screen.queryByText(/kept trying to start agents/)).toBeNull();
  });

  it('wakes the Lead again from the Retry button', async () => {
    const port = vi.fn<TreeRetryPort>(async () => ({ kind: 'retried' }));
    registerTreeRetryPort({ port });
    const view = blockedView(['it named a role that does not exist']);
    renderDock(view);

    fireEvent.click(screen.getByRole('button', { name: 'Retry the request' }));

    await waitFor(() => expect(port).toHaveBeenCalledWith({ treeId: view.tree.id }));
  });

  it('draws no card when the tree is blocked for another reason', () => {
    renderDock(blockedView(null));

    expect(screen.queryByRole('group', { name: 'No agent could start. Try again?' })).toBeNull();
  });
});
