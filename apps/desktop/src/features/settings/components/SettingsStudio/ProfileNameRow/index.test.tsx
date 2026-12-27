// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { aProject, aWorkspace } from '@goodboy/types/testing';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { SETTING_PROFILE_NAME } from '../../../settings';
import { ProfileNameRow } from '.';

const HARBORLINE = aWorkspace({ name: 'Harborline' });

const LEDGER = aProject({ workspaceId: HARBORLINE.id, name: 'ledger-core', kind: 'repo' });

let useAppStore: StoryStore;

const field = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Your name' });

const stored = () => useAppStore.getState().settings[SETTING_PROFILE_NAME];

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ folder_git_author_name: 'Sam Rivera', db_execute: { rowsAffected: 1 } });
  useAppStore.setState({
    workspaces: [HARBORLINE],
    currentWorkspaceId: HARBORLINE.id,
    projects: [LEDGER],
  });
});

afterEach(cleanup);

describe('your name', () => {
  it('offers the name git has without saving it', async () => {
    render(<ProfileNameRow />);

    await screen.findByText('From git. Write another one to change it.');
    expect(field().value).toBe('');
    expect(field().placeholder).toBe('Sam Rivera');
    fireEvent.blur(field());
    expect(stored()).toBeUndefined();
  });

  it('saves what you write', async () => {
    render(<ProfileNameRow />);

    fireEvent.change(field(), { target: { value: ' Mara Chen ' } });
    fireEvent.blur(field());

    await waitFor(() => expect(stored()).toBe('Mara Chen'));
    screen.getByText('Shown in the left column.');
  });

  it('keeps the old name when the save fails, and says so', async () => {
    useAppStore.setState({
      settings: { [SETTING_PROFILE_NAME]: 'Mara' },
      saveSetting: async () => {
        throw new Error('database is locked');
      },
    });
    render(<ProfileNameRow />);

    fireEvent.change(field(), { target: { value: 'Robin' } });
    fireEvent.blur(field());

    expect((await screen.findByRole('alert')).textContent).toContain("Couldn't save. Still Mara.");
    expect(field().value).toBe('Mara');
    expect(stored()).toBe('Mara');
  });
});
