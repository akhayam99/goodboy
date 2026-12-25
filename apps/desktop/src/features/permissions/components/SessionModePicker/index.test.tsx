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
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { brandId, type ClaudePermissionMode, type WorkspaceId } from '@goodboy/types';
import { aSession, aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { SessionModePicker } from '.';

type StoryState = ReturnType<StoryStore['getState']>;

const HARBORLINE = brandId<WorkspaceId>({ value: 'workspace-harborline' });

let useAppStore: StoryStore;

const setMode = vi.fn<StoryState['setSessionPermissionMode']>(async () => undefined);

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  setMode.mockClear();
});

afterEach(cleanup);

type SeedParams = {
  readonly rules: ClaudePermissionMode;
  readonly picked: ClaudePermissionMode;
  readonly isLead?: boolean;
  readonly level?: number;
};

const show = ({ rules, picked, isLead = true, level = 3 }: SeedParams): void => {
  const session = aSession({ workspaceId: HARBORLINE, permissionMode: picked });
  useAppStore.setState({
    workspaces: [aWorkspace({ id: HARBORLINE, defaultPermissionMode: rules })],
    sessions: [session],
    workspaceValues: { [HARBORLINE]: { 'auto.level': JSON.stringify({ defaultLevel: level }) } },
    loadWorkspaceValue: vi.fn<StoryState['loadWorkspaceValue']>(async () => null),
    setSessionPermissionMode: setMode,
  });
  render(
    <SessionModePicker session={session} activeProvider="anthropic" hasLead isLead={isLead} />,
  );
};

describe('the mode picker of a session with a Lead', () => {
  it('stays out of the way of a Lead nothing holds back', () => {
    show({ rules: 'bypassPermissions', picked: 'default' });

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows Read only picked in the session and lifts it to what the level gives', () => {
    show({ rules: 'bypassPermissions', picked: 'plan' });
    fireEvent.click(screen.getByRole('button', { name: 'Edits: Read only' }));
    fireEvent.click(screen.getByText('Full access'));

    expect(setMode).toHaveBeenCalledWith(expect.any(String), 'bypassPermissions');
  });

  it('shows what Rules say and offers nothing looser', () => {
    show({ rules: 'default', picked: 'bypassPermissions' });
    fireEvent.click(screen.getByRole('button', { name: 'Edits: Ask first' }));

    expect(screen.getByText('Full access').closest('button')?.disabled).toBe(true);
    expect(screen.getAllByText('Rules say Ask first')).toHaveLength(2);
  });

  it('tells an agent beside the Lead the mode its level really gives', () => {
    show({ rules: 'bypassPermissions', picked: 'bypassPermissions', isLead: false, level: 1 });
    fireEvent.click(screen.getByRole('button', { name: 'Edits: Ask first' }));

    expect(screen.getAllByText("The Lead's level sets this")).toHaveLength(2);
  });
});
