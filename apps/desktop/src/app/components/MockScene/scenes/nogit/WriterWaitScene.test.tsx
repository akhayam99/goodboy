// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () => {
  const { sceneInvoke } = await import('../../../../../test/sceneInvoke');
  return { invoke: vi.fn((command: string, args?: unknown) => sceneInvoke({ command, args })) };
});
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
} from '../../../../../store/storyHarness';
import { clearSceneInvoke } from '../../../../../test/sceneInvoke';
import { WriterWaitScene } from './WriterWaitScene';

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
