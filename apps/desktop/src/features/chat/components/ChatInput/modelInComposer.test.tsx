// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../store/storyHarness';
import { queueOnlyInvoke } from '../../../../test/queueOnlyInvoke';
import { AutoChatScene } from '../../../../app/components/MockScene/scenes/u24/AutoChatScene';
import { P10ChildComposerScene } from '../../../../app/components/MockScene/scenes/u36/P10ChildComposerScene';

const WAIT = { timeout: 15_000 };
const TEST_TIMEOUT_MS = 40_000;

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

describe('the model of an agent page', () => {
  it(
    'is picked in the composer, and nowhere else on the page',
    async () => {
      render(
        <ToastProvider>
          <P10ChildComposerScene theme="light" />
        </ToastProvider>,
      );
      const box = await screen.findByPlaceholderText('Message Implementer', undefined, WAIT);
      const composer = box.closest<HTMLElement>('[data-drop-composer]');
      if (composer === null) {
        throw new Error('the agent page has no composer box');
      }

      const pickers = screen.getAllByRole('button', { name: /^Model routing:/ });
      expect(pickers).toHaveLength(1);
      expect(within(composer).getByRole('button', { name: /^Model routing:/ })).toBe(pickers[0]);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'of a Lead sits at the right of its footer, after the initiative and the limit',
    async () => {
      render(
        <ToastProvider>
          <AutoChatScene state="working" />
        </ToastProvider>,
      );
      const box = await screen.findByPlaceholderText('Message Lead', undefined, WAIT);
      const composer = box.closest<HTMLElement>('[data-drop-composer]');
      if (composer === null) {
        throw new Error('the Lead page has no composer box');
      }

      const picker = screen.getByRole('button', { name: /^Model routing:/ });
      const limit = within(composer).getByRole('button', { name: /^Limit: / });
      expect(limit.compareDocumentPosition(picker)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    },
    TEST_TIMEOUT_MS,
  );
});
