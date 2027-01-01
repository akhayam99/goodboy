// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ToastProvider } from '../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../../../../test/sceneInvoke';
import { WriterWaitScene } from './WriterWaitScene';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) => {
    if (typeof command !== 'string') {
      throw new Error('The scene command must be a string.');
    }
    return sceneInvoke({ command, args });
  });
});

afterEach(() => {
  cleanup();
  clearSceneInvoke();
});

describe('a message that waits for the folder', () => {
  it('says that it waits, never that the answer is being written', async () => {
    render(
      <ToastProvider>
        <WriterWaitScene theme="light" />
      </ToastProvider>,
    );

    await screen.findByText('Waiting to write in acme-notes.', undefined, { timeout: 15_000 });
    expect(screen.getAllByText('Waiting for acme-notes').length).toBeGreaterThan(0);
    expect(screen.queryByText('Writing the answer')).toBeNull();
    expect(screen.queryByText('Thinking')).toBeNull();
  });
});
