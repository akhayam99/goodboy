// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { ClaudePermissionMode } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  WORKSPACE_ID,
  seedBoardScene,
} from '../../../../app/components/MockScene/scenes/BoardScene';
import { SessionDraftPane } from '.';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ gh_run: { stdout: 'harborline/ledger-core', stderr: '', exitCode: 0 } });
  seedBoardScene();
});

afterEach(cleanup);

type ShowParams = {
  readonly rules: ClaudePermissionMode;
};

const show = async ({ rules }: ShowParams): Promise<void> => {
  useAppStore.setState((state) => ({
    workspaces: state.workspaces.map((workspace) => ({
      ...workspace,
      defaultPermissionMode: rules,
    })),
  }));
  useAppStore.getState().openSessionDraft();
  render(
    <ToastProvider>
      <SessionDraftPane workspaceId={WORKSPACE_ID} />
    </ToastProvider>,
  );
  await screen.findByRole('textbox', { name: 'Goal' });
};

describe('Start under the mode chosen for new sessions', () => {
  it('says in one line that Read only wins over the level', async () => {
    await show({ rules: 'plan' });

    screen.getByText('Rules say Read only, so this run changes nothing.');
  });

  it('says that Edits allowed lowers a level that would run commands', async () => {
    await show({ rules: 'acceptEdits' });

    screen.getByText('Rules say Edits allowed, so this run asks before commands and new agents.');
  });

  it('says nothing when nobody chose a mode', async () => {
    await show({ rules: 'bypassPermissions' });

    expect(screen.queryByText(/^Rules say/)).toBeNull();
  });
});
