// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { defaultHiddenModels, MODEL_CATALOGS } from '@goodboy/core/providers';
import { aWorkspace } from '@goodboy/types/testing';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../../../store/storyHarness';
import { ModelsLine } from '.';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

let useAppStore: StoryStore;

const WORKSPACE = aWorkspace({ name: 'Harborline' });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    workspaces: [WORKSPACE],
    currentWorkspaceId: WORKSPACE.id,
    listedModels: [],
  });
});

afterEach(cleanup);

describe('the models line of a provider', () => {
  it('counts the models that are on and opens them in Workspace, Models', () => {
    render(<ModelsLine providerId="anthropic" />);

    const total = MODEL_CATALOGS.anthropic.length;
    const off = defaultHiddenModels().anthropic?.length ?? 0;
    screen.getByText(`${total - off} of ${total} models are on`);
    fireEvent.click(screen.getByRole('button', { name: 'Open Models' }));

    expect(useAppStore.getState().appStudio).toMatchObject({
      kind: 'workspace',
      tab: 'models',
      row: 'models-by-weight',
    });
  });

  it('says how many models of the account the catalog lacks', () => {
    useAppStore.setState({
      listedModels: [
        { providerId: 'anthropic', accountId: 'harborline', ids: ['one', 'two'], checkedAt: 0 },
      ],
    });
    render(<ModelsLine providerId="anthropic" />);

    screen.getByText(/2 more models of this account are too new/);
  });
});
