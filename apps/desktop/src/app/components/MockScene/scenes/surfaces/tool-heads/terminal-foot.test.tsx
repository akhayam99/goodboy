// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () => {
  const { sceneInvoke } = await import('../../../../../../test/sceneInvoke');
  return { invoke: vi.fn((command: string, args?: unknown) => sceneInvoke({ command, args })) };
});
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));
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
} from '../../../../../../store/storyHarness';
import { clearSceneInvoke } from '../../../../../../test/sceneInvoke';
import { TERMINAL_FOOT_SCENES } from './terminal-foot';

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
