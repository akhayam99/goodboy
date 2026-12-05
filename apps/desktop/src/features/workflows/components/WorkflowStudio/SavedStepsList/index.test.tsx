// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { ToastProvider } from '../../../../../shared/components/Toast';
import { SavedStepsList } from './index';

let useAppStore: StoryStore;

const HARBORLINE = aWorkspace({ name: 'Harborline', slug: 'harborline' });

const renderList = () =>
  render(
    <ToastProvider>
      <SavedStepsList workspaceId={HARBORLINE.id} connectedProviders={[]} />
    </ToastProvider>,
  );

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({ workspaces: [HARBORLINE], currentWorkspaceId: HARBORLINE.id });
});

afterEach(cleanup);

describe('SavedStepsList', () => {
  it('says no steps are saved only once the library has loaded', () => {
    renderList();
    expect(screen.queryByText('No saved steps yet')).toBeNull();
    act(() => {
      useAppStore.setState({ stepLibrary: { [HARBORLINE.id]: [] } });
    });
    expect(screen.queryByText('No saved steps yet')).not.toBeNull();
  });
});
