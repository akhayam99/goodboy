// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { CheckCheck } from '@goodboy/ui/icons';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { gitlabMrFixture } from '../../../../../store/slices/mount-request/testing/gitlabMrFixture';
import { NoOpenComments } from '.';

const { ledger, ledgerMount, makeMr, mountState } = gitlabMrFixture;

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

type ShowParams = {
  readonly isHeld: boolean;
};

const show = ({ isHeld }: ShowParams): void => {
  const mr = {
    ...makeMr({ iid: 57, name: 'ledger-core' }),
    hasResolvedBlockingDiscussions: !isHeld,
  };
  store.setState({
    mountRequests: {
      [ledgerMount]: mountState({
        mountId: ledgerMount,
        projectId: ledger.id,
        name: 'ledger-core',
        mr,
      }),
    },
  });
  render(<NoOpenComments mountId={ledgerMount} icon={CheckCheck} />);
};

describe('the Comments tab with nothing open', () => {
  it('says that GitLab still holds the merge for a comment on no line', () => {
    show({ isHeld: true });

    screen.getByText('No open comments on files');
    screen.getByText(/GitLab wants every comment resolved/);
  });

  it('says nothing more when GitLab holds nothing', () => {
    show({ isHeld: false });

    screen.getByText('No open comments');
    expect(screen.queryByText(/GitLab wants/)).toBeNull();
  });
});
