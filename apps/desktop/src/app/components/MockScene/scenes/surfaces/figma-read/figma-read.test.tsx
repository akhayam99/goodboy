// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { queueOnlyInvoke } from '../../../../../../test/queueOnlyInvoke';
import { FIGMA_READ_SCENES } from './figma-read';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command?: unknown, args?: unknown) =>
    queueOnlyInvoke({ command, args }),
  );
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

type MountParams = {
  readonly id: keyof typeof FIGMA_READ_SCENES;
};

const mount = async ({ id }: MountParams) => {
  const Scene = FIGMA_READ_SCENES[id];
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(6_000);
  });
};

describe('the Figma read scenes', () => {
  it('asks once to sign in to Figma, next to the linked design', async () => {
    await mount({ id: 'figma-read-sign-in' });
    screen.getByTestId('figma-design-chip');
    screen.getByText("This frame wasn't read because you're not signed in to Figma.");
    expect(screen.getAllByRole('button', { name: 'Sign in to Figma' })).toHaveLength(1);
  });

  it('shows one failure line that names the reason and offers Retry', async () => {
    await mount({ id: 'figma-read-failed' });
    screen.getByText(
      "This frame wasn't read because your Figma account has no access to the file.",
    );
    expect(screen.getAllByRole('button', { name: 'Retry' })).toHaveLength(1);
  });
});
