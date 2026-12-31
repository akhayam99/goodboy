// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@tauri-apps/api/path', () => ({ homeDir: async () => '/mock/home' }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';
import { aProject, aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { StartFolderLine } from './index';

const workspace = aWorkspace({ name: 'Harborline', slug: 'harborline' });
const harborline = aProject({
  workspaceId: workspace.id,
  name: 'harborline',
  rootPath: '/mock/home/Projects/harborline',
  kind: 'folder',
});
const notes = aProject({
  workspaceId: workspace.id,
  name: 'harborline-notes',
  rootPath: '/mock/home/Documents/harborline-notes',
  kind: 'folder',
});
const online = aProject({
  workspaceId: workspace.id,
  name: 'ledger-core',
  rootPath: '/mock/home/Projects/ledger-core',
  kind: 'repo',
});

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({ workspaces: [workspace], projects: [harborline] });
});

afterEach(cleanup);

const lineOf = () => render(<StartFolderLine workspaceId={workspace.id} />).container;

describe('StartFolderLine', () => {
  it('says the folder a session works in', async () => {
    const line = lineOf();

    await waitFor(() => expect(line.textContent).toBe('Works in~/Projects/harborline'));
  });

  it('counts many folders, and names the one that is picked', async () => {
    useAppStore.setState({ projects: [harborline, notes] });
    const line = lineOf();
    expect(line.textContent).toBe('Works in 2 folders');

    useAppStore
      .getState()
      .patchSessionDraft({ workspaceId: workspace.id, patch: { projectIds: [notes.id] } });

    await waitFor(() => expect(line.textContent).toBe('Works in~/Documents/harborline-notes'));
  });

  it('leaves a repository to its branch line', () => {
    useAppStore.setState({ projects: [harborline, online] });

    expect(lineOf().textContent).toBe('');
  });
});
