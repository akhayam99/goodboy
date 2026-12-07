// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { ToastProvider } from '../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../../../../test/sceneInvoke';
import { MOCK_SCENES } from '../../registry';

const SETTLE_MS = 2_000;

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  clearSceneInvoke();
  storySpies.tauriInvoke.mockImplementation((command, args) => {
    if (typeof command !== 'string') {
      throw new Error('The scene command must be a string.');
    }
    return sceneInvoke({ command, args });
  });
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const mount = async ({ name }: { readonly name: string }): Promise<void> => {
  const Scene = MOCK_SCENES[name];
  if (Scene === undefined) {
    throw new Error(`no scene ${name}`);
  }
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
  });
};

describe.each([
  { name: 'u47-comment-run-working-page', theme: 'dark' },
  { name: 'u47-comment-run-working-page-light', theme: 'light' },
])('the comment run page scene in $theme', ({ name, theme }) => {
  it('quotes the three notes once, in one box, at the top of the chat', async () => {
    await mount({ name });

    expect(document.documentElement.getAttribute('data-theme') === 'light').toBe(theme === 'light');
    const boxes = document.querySelectorAll('[data-comment-run-quote]');
    expect(boxes).toHaveLength(1);
    expect(boxes[0]?.querySelectorAll('[data-comment-run-quote-item]')).toHaveLength(3);
    expect(boxes[0]?.textContent).toContain('Your note');
    expect(boxes[0]?.textContent).toContain('idempotency.ts:24');
  });
});
