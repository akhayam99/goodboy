// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { startSettingsRowOf } from '../../../../../__tests__/helpers/startSettingsRowOf';
import { ToastProvider } from '../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
} from '../../../../../store/storyHarness';
import { MOCK_SCENES } from '../../registry';
import { U30_START_FORM_SCENES } from './start-form';

const WAIT = { timeout: 15_000 };

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({
    db_select: [],
    db_execute: { rowsAffected: 0 },
    worktree_list_branch_names: [],
  });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

type MountParams = {
  readonly id: keyof typeof U30_START_FORM_SCENES;
};

const mount = ({ id }: MountParams): void => {
  const Scene = U30_START_FORM_SCENES[id];
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
};

const settingsRow = async () =>
  startSettingsRowOf({ group: await screen.findByRole('group', { name: 'Run settings' }, WAIT) });

describe('the u30 start form scenes', () => {
  it('registers every scene', () => {
    for (const [id, Scene] of Object.entries(U30_START_FORM_SCENES)) {
      expect(MOCK_SCENES[id]).toBe(Scene);
    }
  });

  it('draws the workflow plan with its steps, the settings sentence and Change open', async () => {
    mount({ id: 'u30-start-form' });

    const row = await settingsRow();
    expect(
      screen.getByRole('tab', { name: 'The Lead plans it' }).getAttribute('aria-selected'),
    ).toBe('true');
    expect(screen.getByRole('combobox', { name: 'Workflow' }).textContent).toContain(
      'Fix a layout',
    );
    expect(document.querySelector('[data-start-settings-line]')?.textContent).toMatch(
      /^Workflow Fix a layout · Limit \$8\.00, then pause · /,
    );
    row.getByRole('combobox', { name: 'Projects' });
    row.getByRole('button', { name: /^Initiative level 3, / });
    expect(row.queryByRole('button', { name: /^Edits:/ })).toBeNull();
    row.getByRole('button', { name: /^Limit: \$8\.00/ });
    within(screen.getByRole('list', { name: 'Workflow steps' })).getAllByRole('listitem');
    screen.getByRole('checkbox', { name: 'Keep its steps as written' });
    screen.getByRole('button', { name: 'Start' });
    expect(document.body.textContent).not.toMatch(/preset/i);
  });

  it('draws the agent kind with a role and no limit or level', async () => {
    mount({ id: 'u30-start-form-agent' });

    const row = await settingsRow();
    expect(screen.getByRole('combobox', { name: 'Role' }).textContent).toContain('Scout');
    expect(row.queryByRole('button', { name: /^Limit: / })).toBeNull();
    expect(row.queryByRole('button', { name: /^Initiative level/ })).toBeNull();
    screen.getByRole('button', { name: 'Start' });
  });

  it('draws the Auto and Orchestrated kinds', async () => {
    mount({ id: 'u30-start-form-auto' });
    screen.getByRole('button', { name: 'Start' });
    (await settingsRow()).getByRole('button', { name: /^Initiative level/ });
    cleanup();

    mount({ id: 'u30-start-form-orchestrated' });
    expect(await screen.findByRole('button', { name: 'Start' }, WAIT)).toBeDefined();
  });

  it('draws the unpicked state with the workflow it suggests, never one it took', async () => {
    mount({ id: 'u30-start-form-auto-picks' });

    await settingsRow();
    const line = screen.getByText(/^Starts[ ]as/);
    expect(line.textContent).not.toContain('Fix a layout');
    expect(screen.getByRole('combobox', { name: 'Workflow' }).textContent).toBe(
      'WorkflowAuto · likely Fix a layout',
    );
  });

  it('opens the level and the Limit popovers inside the window', async () => {
    mount({ id: 'u30-start-form-level-open' });
    const level = await screen.findByRole('dialog', { name: 'Initiative level' }, WAIT);
    expect(within(level).getAllByRole('button', { pressed: false })).toHaveLength(4);
    cleanup();

    mount({ id: 'u30-start-form-limit-open' });
    await screen.findByRole('dialog', { name: /^Limit for/ }, WAIT);
  });
});
