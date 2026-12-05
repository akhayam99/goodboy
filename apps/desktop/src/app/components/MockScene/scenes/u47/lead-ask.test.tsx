// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, within } from '@testing-library/react';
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

const mount = async (): Promise<HTMLElement> => {
  const Scene = MOCK_SCENES['u47-lead-ask-long-answer'];
  if (Scene === undefined) {
    throw new Error('no scene u47-lead-ask-long-answer');
  }
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
  });
  const dock = document.querySelector<HTMLElement>('[data-conversation-dock]');
  if (dock === null) {
    throw new Error('no dock');
  }
  return dock;
};

describe('the u47 Lead asks scene', () => {
  it('docks the Lead question as an answer field, under a composer that names the Lead', async () => {
    const dock = await mount();

    within(dock).getByText('Where should the payment retry live?');
    within(dock).getAllByRole('button', { name: 'Answer' });
    expect(
      within(dock).queryAllByRole('radio').length +
        within(dock).queryAllByRole('textbox', { name: 'Your answer' }).length,
    ).toBeGreaterThan(0);
    const composer = document.querySelector<HTMLTextAreaElement>('[data-composer-field] textarea');
    expect(composer?.placeholder).toBe('Message Lead');
  });
});
