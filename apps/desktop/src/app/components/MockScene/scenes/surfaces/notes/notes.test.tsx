// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({
  emit: vi.fn(async () => undefined),
  listen: vi.fn(async () => () => undefined),
}));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { NOTES_SCENES } from './notes';

const WAIT = { timeout: 8_000 };

type MountParams = {
  readonly id: keyof typeof NOTES_SCENES;
};

const mount = async ({ id }: MountParams): Promise<HTMLElement> => {
  const Scene = NOTES_SCENES[id];
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
  return screen.findByRole('dialog', { name: 'Notes' }, WAIT);
};

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  localStorage.clear();
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
});

afterEach(() => {
  cleanup();
  clearSceneInvoke();
  vi.restoreAllMocks();
});

describe('the notes scenes', () => {
  it('shows every section of a normal day', async () => {
    const panel = within(await mount({ id: 'notes' }));

    await panel.findByRole('region', { name: 'Today' }, WAIT);
    panel.getByRole('region', { name: 'Later' });
    panel.getByRole('region', { name: 'Notes' });
    panel.getByText('When CI is green');
    panel.getByRole('button', { name: '2 done' });
  });

  it('shows ten late ones as three and a way to the rest', async () => {
    const panel = within(await mount({ id: 'notes-life' }));

    const late = within(await panel.findByRole('region', { name: 'Late' }, WAIT));
    late.getByRole('button', { name: 'Show 8 more late' });
    late.getByRole('button', { name: 'All to tomorrow' });
  });

  it('says one line when there is nothing', async () => {
    const panel = within(await mount({ id: 'notes-empty' }));

    await panel.findByText('Write anything. A date in it becomes a reminder.', {}, WAIT);
  });

  it('shows what is late and due today in another workspace, with its name', async () => {
    const panel = within(await mount({ id: 'notes-elsewhere' }));

    const late = within(
      await panel.findByRole('region', { name: 'Late in other workspaces' }, WAIT),
    );
    expect(late.getAllByText('Northwind')).toHaveLength(3);
    panel.getByRole('region', { name: 'Today in other workspaces' });
  });

  it('opens a long note whole', async () => {
    const panel = within(await mount({ id: 'notes-long' }));

    const field = await panel.findByRole<HTMLTextAreaElement>('textbox', { name: 'Note' }, WAIT);
    expect(field.value.length).toBeGreaterThan(4_000);
    expect(field.value).toContain('because December is already closed');
  });
});
