// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { queueOnlyInvoke } from '../../../../../../test/queueOnlyInvoke';
import { AutoChatScene } from '../../../../../../app/components/MockScene/scenes/u24/AutoChatScene';

const WAIT = { timeout: 15_000 };
const TEST_TIMEOUT_MS = 40_000;

type ToolbarParams = {
  readonly placeholder: string;
};

const toolbarOf = async ({ placeholder }: ToolbarParams): Promise<HTMLElement> => {
  const box = await screen.findByPlaceholderText(placeholder, undefined, WAIT);
  const toolbar = box
    .closest('[data-drop-composer]')
    ?.querySelector<HTMLElement>('[data-composer-toolbar]');
  if (toolbar == null) {
    throw new Error('the composer has no footer');
  }
  return toolbar;
};

const labelsOf = (toolbar: HTMLElement): ReadonlyArray<string> =>
  within(toolbar)
    .getAllByRole('button')
    .map((button) => button.getAttribute('aria-label') ?? '');

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command?: unknown, args?: unknown) =>
    queueOnlyInvoke({ command, args }),
  );
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('the footer of the chat box', () => {
  it(
    'shows the spend first right of the initiative on a Lead, then the model',
    async () => {
      render(
        <ToastProvider>
          <AutoChatScene state="working" />
        </ToastProvider>,
      );
      const toolbar = await toolbarOf({ placeholder: 'Message the Lead' });

      const labels = labelsOf(toolbar);
      const initiative = labels.findIndex((label) => label.startsWith('Initiative level'));
      const model = labels.findIndex((label) => label.startsWith('Model routing:'));
      expect(initiative).toBeGreaterThan(0);
      expect(labels[initiative + 1]).toMatch(/^Spent \$[\d.]+ of \$[\d.]+$/);
      expect(model).toBeGreaterThan(initiative + 1);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'keeps the model and the spend of the run on a helper agent, with no initiative',
    async () => {
      render(
        <ToastProvider>
          <AutoChatScene state="working" selected="planner" />
        </ToastProvider>,
      );
      const toolbar = await toolbarOf({ placeholder: 'Message Planner' });

      const labels = labelsOf(toolbar);
      expect(labels.some((label) => label.startsWith('Model routing:'))).toBe(true);
      expect(labels.some((label) => label.startsWith('Initiative level'))).toBe(false);
      expect(labels.filter((label) => label.startsWith('Spent '))).toHaveLength(1);
    },
    TEST_TIMEOUT_MS,
  );
});
