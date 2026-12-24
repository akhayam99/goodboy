// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock(
  '../../../../../../shared/components/GenericTerminalPanel/LazyGenericTerminalPanel',
  () => ({
    LazyGenericTerminalPanel: () => <div data-testid="terminal-panel" />,
  }),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, waitFor, within } from '@testing-library/react';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { TERMINAL_FOOT_SCENES } from './terminal-foot';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
});

afterEach(() => {
  cleanup();
  clearSceneInvoke();
});

describe('the terminal foot scenes', () => {
  it.each(Object.keys(TERMINAL_FOOT_SCENES))(
    '%s names the folder beside Run in every width',
    async (id) => {
      const Scene = TERMINAL_FOOT_SCENES[id];
      if (Scene === undefined) {
        throw new Error(`no scene ${id}`);
      }
      render(
        <ToastProvider>
          <Scene />
        </ToastProvider>,
      );

      const feet = await waitFor(() => {
        const found = Array.from(document.querySelectorAll<HTMLElement>('[data-terminal-foot]'));
        expect(found).toHaveLength(3);
        return found;
      });
      for (const foot of feet) {
        const scope = within(foot).getByRole('combobox', { name: 'Terminal folder' });
        expect(scope.textContent).toContain('retry-webhook-deliveries');
        within(foot).getByRole('button', { name: 'Run a script' });
      }
    },
  );
});
