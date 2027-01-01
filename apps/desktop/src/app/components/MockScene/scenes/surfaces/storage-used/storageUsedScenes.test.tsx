// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () => {
  const { sceneInvoke } = await import('../../../../../../test/sceneInvoke');
  return { invoke: vi.fn((command: string, args?: unknown) => sceneInvoke({ command, args })) };
});
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../../store/storyHarness';
import { clearSceneInvoke } from '../../../../../../test/sceneInvoke';
import { STORAGE_USED_SCENES } from './storageUsedScenes';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
  clearSceneInvoke();
});

describe('the storage page with a folder that a project uses', () => {
  it('shows it in In use with the name of the project', async () => {
    const Scene = STORAGE_USED_SCENES['storage-used-light'];
    render(<Scene />);

    await screen.findByText('ledger-exports uses this folder', undefined, { timeout: 15_000 });
    expect(screen.queryByText('A project uses this folder')).toBeNull();
  });
});
