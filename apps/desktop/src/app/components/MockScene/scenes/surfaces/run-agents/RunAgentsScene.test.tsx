// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../../../test/fakeResizeObserver';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { RunAgentsScene } from './RunAgentsScene';

const PAGE_LOAD_MS = 20_000;

type PlaceParams = {
  readonly at: 'agents' | 'activity';
};

const agentLabelsAt = async ({ at }: PlaceParams): Promise<ReadonlyArray<string | null>> => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
  const { container } = render(
    <ToastProvider>
      <RunAgentsScene variant="running" at={at} />
    </ToastProvider>,
  );
  await waitFor(() => expect(container.querySelector('[data-run-agent]')).not.toBeNull(), {
    timeout: PAGE_LOAD_MS,
  });
  const labels = [...container.querySelectorAll('[data-run-agent] [data-run-head]')].map((head) =>
    head.getAttribute('aria-label'),
  );
  cleanup();
  return labels;
};

beforeAll(async () => {
  installFakeResizeObserver();
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

afterEach(() => {
  cleanup();
  clearSceneInvoke();
});

describe('the agents of a run', () => {
  it(
    'have the same word on the Agents page and in the Activity',
    async () => {
      const onAgents = await agentLabelsAt({ at: 'agents' });
      const inActivity = await agentLabelsAt({ at: 'activity' });

      expect(onAgents).toContain('8 Restart the gateway in the middle, Not ok');
      expect(inActivity).toEqual(onAgents);
    },
    STORE_IMPORT_TIMEOUT_MS,
  );

  it(
    'puts all that waits for you on top of the Activity, a permission too',
    async () => {
      await resetStoryStore();
      storySpies.tauriInvoke.mockImplementation((command, args) =>
        sceneInvoke({ command: String(command), args }),
      );
      render(
        <ToastProvider>
          <RunAgentsScene variant="waiting" at="activity" />
        </ToastProvider>,
      );

      const permission = await screen.findByRole(
        'button',
        { name: 'Tester wants to run a command, pnpm --filter payments-api test:limits' },
        { timeout: PAGE_LOAD_MS },
      );
      const list = screen.getByRole('list', { name: 'What waits for you' });
      expect(list.contains(permission)).toBe(true);
      within(list).getByRole('button', { name: /^Does a tenant see its limit/ });
      expect(within(list).getAllByRole('button')).toHaveLength(3);
    },
    STORE_IMPORT_TIMEOUT_MS,
  );
});
