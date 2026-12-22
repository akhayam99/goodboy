// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../worktree/worktree', async () => {
  const actual = await vi.importActual<typeof import('../../../../worktree/worktree')>(
    '../../../../worktree/worktree',
  );
  return {
    ...actual,
    listBranchNames: vi.fn(async () => ['feat/export', 'main', 'release/2.4']),
  };
});

import type { ComponentProps } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { brandId, type MountId, type SessionId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { BranchBaseRow } from '.';

const SESSION_ID = brandId<SessionId>({ value: 'session-ledger-export' });
const FIRST_MOUNT = brandId<MountId>({ value: 'mount-payments-api' });
const SECOND_MOUNT = brandId<MountId>({ value: 'mount-notify-relay' });

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({ sessions: [aSession({ id: SESSION_ID })] });
});

afterEach(cleanup);

type ControlsOf = ComponentProps<typeof BranchBaseRow>['controls'];

type ControlsParams = {
  readonly mountId: MountId;
};

const controlsOf = ({ mountId }: ControlsParams): ControlsOf => ({
  isChangingBase: false,
  isChoosingRebaseBase: true,
  projectId: null,
  projectRoot: '',
  projectBaseBranch: null,
  mountId,
  mountRepoRoot: '/repos/payments-api',
  closeChangingBase: vi.fn(),
  closeChoosingRebaseBase: vi.fn(),
});

describe('BranchBaseRow', () => {
  it('drops the chosen base and its confirmation when the target mount changes', async () => {
    const view = render(
      <BranchBaseRow
        sessionId={SESSION_ID}
        controls={controlsOf({ mountId: FIRST_MOUNT })}
        ownBranch="feat/export"
      />,
    );
    fireEvent.click(await screen.findByRole('combobox', { name: 'Rebase on another branch' }));
    fireEvent.click(await screen.findByRole('option', { name: /release\/2\.4/ }));
    expect(screen.getByRole('button', { name: 'Rebase on release/2.4' })).toBeTruthy();

    view.rerender(
      <BranchBaseRow
        sessionId={SESSION_ID}
        controls={controlsOf({ mountId: SECOND_MOUNT })}
        ownBranch="feat/export"
      />,
    );

    expect(screen.queryByRole('button', { name: 'Rebase on release/2.4' })).toBeNull();
  });
});
