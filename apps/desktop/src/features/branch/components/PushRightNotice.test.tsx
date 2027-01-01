// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { aSession, aWorkspace } from '@goodboy/types/testing';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { PushRightNotice } from './PushRightNotice';

const WORKSPACE = aWorkspace({ name: 'Harborline', slug: 'harborline' });
const SESSION = aSession({ workspaceId: WORKSPACE.id });
const MISSING = 'GitHub asks for one more right: workflow';

let useAppStore: StoryStore;
let scopes: ReadonlyArray<string>;

const signInWhichLeaves = ({ rights }: { readonly rights: ReadonlyArray<string> }) =>
  stubStoryInvoke({
    gh_status: () => ({
      available: true,
      mode: 'gh-cli',
      version: '2.102.0',
      user: 'robin-hale',
      scopes,
      scoped: false,
    }),
    gh_sign_in_start: {
      runId: 'run-1',
      code: 'WDJB-MJHT',
      url: 'https://github.com/login/device',
      isShared: false,
    },
    gh_sign_in_wait: () => {
      scopes = rights;
      return 'done';
    },
    gh_sign_in_cancel: null,
    gh_account_proof: {
      user: 'robin-hale',
      name: null,
      scopes: rights,
      repo: null,
      issueCount: null,
      issues: [],
    },
  });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  scopes = ['repo'];
  useAppStore.setState({
    workspaces: [WORKSPACE],
    currentWorkspaceId: WORKSPACE.id,
    sessions: [SESSION],
  });
});

afterEach(cleanup);

const addTheRight = async () => {
  render(<PushRightNotice sessionId={SESSION.id} right="workflow" />);
  fireEvent.click(screen.getByRole('button', { name: 'Add this right' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Add this right on GitHub' }));
  await screen.findByText(/Signed in as/);
};

describe('the right a push misses', () => {
  it('says the push can go once GitHub lists the right', async () => {
    signInWhichLeaves({ rights: ['repo', 'workflow'] });

    await addTheRight();

    expect(await screen.findByText('Allowed. Push again.', {}, { timeout: 4000 })).toBeDefined();
    expect(screen.queryByText(MISSING)).toBeNull();
  });
});
