// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { MODE_COPY } from '../../../../features/permissions/modeCopy';
import { DEFAULT_MODE_COPY } from '../../../../features/permissions/defaultModeCopy';
import { SETTINGS_WORKSPACE_ID } from '../../MockScene/scenes/audit/settingsSeed';
import { WorkspacePageScene } from '../../MockScene/scenes/surfaces/workspace-page/WorkspacePageScene';
import { pickFromListbox } from '../../../../test/pickFromListbox';

const WAIT = { timeout: 15_000 };

let useAppStore: StoryStore;

const modeOf = () =>
  useAppStore.getState().workspaces.find((workspace) => workspace.id === SETTINGS_WORKSPACE_ID)
    ?.defaultPermissionMode;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  stubStoryInvoke({
    permission_rule_list: [],
    permission_audit_list: [],
    folder_git_probe: null,
  });
});

afterEach(cleanup);

describe('the default for new sessions, in Rules and Initiative', () => {
  it('shows the mode a new session starts with, and saves another one', async () => {
    render(<WorkspacePageScene tab="rules" section="initiative" />);

    const list = await screen.findByRole('combobox', { name: DEFAULT_MODE_COPY.label }, WAIT);
    expect(list.textContent).toContain(MODE_COPY.bypassPermissions.label);
    screen.getByText(`${MODE_COPY.bypassPermissions.promise} ${DEFAULT_MODE_COPY.rule}`);

    await pickFromListbox({ list: DEFAULT_MODE_COPY.label, option: MODE_COPY.plan.label });

    await waitFor(() => expect(modeOf()).toBe('plan'));
    screen.getByText(`${MODE_COPY.plan.promise} ${DEFAULT_MODE_COPY.rule}`);
  });

  it('offers a second row nowhere else in the Rules tab', async () => {
    render(<WorkspacePageScene tab="rules" section="permissions" />);

    await screen.findByRole('region', { name: 'Rules' }, WAIT);
    expect(screen.queryByText(DEFAULT_MODE_COPY.label)).toBeNull();
  });
});

describe('the monthly limit of an agent account, seen from Rules', () => {
  it('is one line that opens Accounts, with nothing to edit here', async () => {
    render(<WorkspacePageScene tab="rules" section="initiative" />);

    fireEvent.click(await screen.findByRole('button', { name: 'Open Accounts' }, WAIT));

    expect(useAppStore.getState().appStudio?.kind).toBe('connections');
  });
});
