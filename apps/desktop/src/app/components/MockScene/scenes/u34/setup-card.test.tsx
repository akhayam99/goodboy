// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import type { ComponentType } from 'react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { ToastProvider } from '../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
} from '../../../../../store/storyHarness';
import { U34_SETUP_CARD_SCENES } from './setup-card';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);
beforeEach(async () => {
  await resetStoryStore();
  localStorage.clear();
  stubStoryInvoke({
    db_select: [],
    db_execute: { rowsAffected: 0 },
    worktree_status: null,
    worktree_remote_url: null,
    turn_quiet: [],
  });
});
afterEach(cleanup);

const mount = (Scene: ComponentType) =>
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );

it('u34-u27-foot-board keeps Settings and the profile row at the foot of the sidebar, no setup line', async () => {
  mount(U34_SETUP_CARD_SCENES['u34-u27-foot-board']);

  const rail = await screen.findByRole('navigation', { name: 'Places' });
  within(rail).getByRole('button', { name: 'Settings' });
  within(rail).getByRole('button', { name: 'About you' });
  expect(rail.textContent).not.toContain('Setup');
});

it('u34-u27-empty-board says where setup stopped, above the first task', async () => {
  mount(U34_SETUP_CARD_SCENES['u34-u27-empty-board']);

  const setup = within(await screen.findByRole('region', { name: 'Setup' }));
  setup.getByRole('button', { name: 'Go on' });
  setup.getByRole('button', { name: 'Hide setup' });
  screen.getByRole('heading', { name: 'What should get done first?' });
});
