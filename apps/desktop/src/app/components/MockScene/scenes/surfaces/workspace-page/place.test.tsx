// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../../shared/lib/db', async () =>
  (await import('../../../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
} from '../../../../../../store/storyHarness';
import { MOCK_SCENES } from '../../../registry';
import { WORKSPACE_PAGE_SCENES } from './place';

const WAIT = { timeout: 15_000 };

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  stubStoryInvoke({
    folder_git_probe: ({ path }: { readonly path: string }) => ({
      path,
      state: 'none',
      rootPath: null,
      branch: null,
      commitCount: 0,
      remoteUrl: null,
      hasRemoteBranch: false,
    }),
  });
});

afterEach(() => {
  cleanup();
});

describe('the Workspace page scenes', () => {
  it('registers the scenes for the capture', () => {
    expect(Object.keys(WORKSPACE_PAGE_SCENES).sort()).toEqual([
      'workspace-page',
      'workspace-page-models',
      'workspace-rules',
    ]);
    expect(MOCK_SCENES['workspace-page']).toBe(WORKSPACE_PAGE_SCENES['workspace-page']);
  });

  it('opens on Projects with the Workspace door lit', async () => {
    const Scene = WORKSPACE_PAGE_SCENES['workspace-page'];
    render(<Scene />);

    await screen.findByRole('button', { name: 'Edit details' }, WAIT);
    expect(screen.getByRole('tab', { name: 'Projects' }).getAttribute('aria-selected')).toBe(
      'true',
    );
  });

  it('switches to Models when the tab is clicked', async () => {
    const Scene = WORKSPACE_PAGE_SCENES['workspace-page'];
    render(<Scene />);

    fireEvent.click(await screen.findByRole('tab', { name: 'Models' }, WAIT));

    expect(await screen.findByRole('region', { name: 'Order' }, WAIT)).toBeDefined();
  });
});
