// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../session/openAttentionTarget', () => ({
  openAttentionTarget: vi.fn(async () => 'landed'),
}));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { FIXTURE_SESSION, aDelegation, aView } from '../../../auto/testing/autoViewFixtures';
import { openAttentionTarget } from '../../../session/openAttentionTarget';
import { LeadPushingNotice } from '.';

const MOUNT_ID = 'mount-ledger-core';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  vi.mocked(openAttentionTarget).mockClear();
});

afterEach(() => {
  cleanup();
});

const recordOf = (state: string) => ({
  mode: 'push',
  state,
  branch: 'harborline/ledger-export',
  sha: 'abc1234',
  leaseSha: null,
  backupRef: null,
  message: null,
  isRetryable: false,
  isConfirmed: false,
  startedAt: null,
  tries: 0,
  reviewerReportId: null,
  differingFiles: null,
  unseenCommits: null,
});

type SeedParams = {
  readonly state: 'running' | 'settled';
  readonly publishState?: string;
};

const seed = ({ state, publishState }: SeedParams): void => {
  const base = aDelegation({
    key: 'writer',
    role: 'implementer',
    state,
    outcome: state === 'settled' ? 'completed' : null,
    result: publishState === undefined ? null : { verified: { publish: recordOf(publishState) } },
  });
  const request =
    state === 'running' ? { ...base.request, publish: { mode: 'push' } } : base.request;
  useAppStore.setState({
    autoTreeViews: {
      [FIXTURE_SESSION]: [
        aView({
          phase: 'waiting',
          delegations: [{ ...base, target: { mountId: MOUNT_ID }, request }],
        }),
      ],
    },
  });
};

const renderNotice = () =>
  render(<LeadPushingNotice sessionId={FIXTURE_SESSION} mountId={MOUNT_ID} />);

describe('LeadPushingNotice', () => {
  it('says the Lead pushes when its agent finishes while the writer works', () => {
    seed({ state: 'running' });
    renderNotice();

    screen.getByText('The Lead pushes this branch when its agent finishes');

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('says the Lead waits for you and opens the ask without a second confirm', () => {
    seed({ state: 'settled', publishState: 'awaiting_confirm' });
    renderNotice();

    screen.getByText('The Lead waits for you to confirm this push');
    fireEvent.click(screen.getByRole('button', { name: 'Review the push' }));

    expect(openAttentionTarget).toHaveBeenCalledWith({
      target: {
        workspaceId: null,
        sessionId: FIXTURE_SESSION,
        reason: 'auto-needs-you',
        agentId: null,
      },
    });
  });

  it('says the Lead is pushing while the push runs', () => {
    seed({ state: 'settled', publishState: 'pushing' });
    renderNotice();

    screen.getByText('The Lead is pushing this branch');

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows nothing once the push settles', () => {
    seed({ state: 'settled', publishState: 'pushed' });
    const { container } = renderNotice();

    expect(container.textContent).toBe('');
  });
});
