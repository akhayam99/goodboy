// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../audit/WorkspaceFrame', () => ({ WorkspaceFrame: () => null }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../store/storyHarness';
import { ToastProvider } from '../../../../../shared/components/Toast';
import { clearSceneInvoke, sceneInvoke } from '../../../../../test/sceneInvoke';
import { installDemoIpc } from '../../demo/director/installDemoIpc';
import { StoryReviewScene } from './StoryReviewScene';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  installDemoIpc();
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
});

afterEach(() => {
  cleanup();
  clearSceneInvoke();
});

describe('StoryReviewScene', () => {
  it('has its diff before the guide starts, so the page never asks for it in vain', async () => {
    render(
      <ToastProvider>
        <StoryReviewScene />
      </ToastProvider>,
    );

    expect(await sceneInvoke({ command: 'worktree_diff', args: {} })).toContain('applyWebhook.ts');
  });
});
