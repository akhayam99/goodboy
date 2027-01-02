// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../../../test/fakeResizeObserver';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { LEAD_MEMORY_SCENES } from './lead-memory';

const WAIT = { timeout: 20_000 } as const;
const TEST_MS = 30_000;

type SceneName = keyof typeof LEAD_MEMORY_SCENES;

const mount = ({ name }: Readonly<{ name: SceneName }>): void => {
  const Scene = LEAD_MEMORY_SCENES[name];
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
};

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  installFakeResizeObserver();
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
});

afterEach(() => {
  cleanup();
  clearSceneInvoke();
  vi.restoreAllMocks();
});

describe('the memory of a Lead on screen', () => {
  it(
    'says the move in one line, names the room left, and opens the notes',
    async () => {
      mount({ name: 'lead-memory-moved' });
      const note = await screen.findByTestId('transcript-memory-note', {}, WAIT);
      expect(note.textContent).toContain('Moved to Claude.');
      await screen.findByText('Memory 78% full', {}, WAIT);

      fireEvent.click(within(note).getByRole('button', { name: 'Notes' }));

      await screen.findByText('Constraints you stated', {}, WAIT);
    },
    TEST_MS,
  );

  it(
    'lists the notes, the plan and the files in one drawer',
    async () => {
      mount({ name: 'lead-memory-notes' });
      await screen.findByText('Constraints you stated', {}, WAIT);
      screen.getByRole('heading', { name: 'Plan' });
      screen.getByRole('heading', { name: 'Agents' });
    },
    TEST_MS,
  );
});
