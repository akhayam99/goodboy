// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { aSession } from '@goodboy/types/testing';
import {
  brandId,
  type IsoDateTime,
  type MountId,
  type PullRequestState,
  type SessionExternalTask,
} from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { MountGithubState } from '../../../../store/types';
import { ResolvesProperty } from './ResolvesProperty';

const SESSION = aSession();
const MOUNT = brandId<MountId>({ value: 'mount-payments-api' });
const AT = brandId<IsoDateTime>({ value: '2026-12-05T09:00:00.000Z' });

const PR: PullRequestState = {
  number: 318,
  title: 'Guard the settlement retry path',
  url: 'https://github.com/harborline/payments-api/pull/318',
  state: 'open',
  mergeable: true,
  checks: null,
  baseBranch: 'main',
  headBranch: 'goodboy/retry-guard',
  isDraft: false,
  reviewDecision: null,
  body: 'Guards the retry path.',
  updatedAt: AT,
};

const TASK: SessionExternalTask = {
  sessionId: SESSION.id,
  provider: 'github',
  externalId: '204',
  identifier: '#204',
  url: 'https://github.com/harborline/payments-api/issues/204',
  title: 'Retried settlements credit the account twice',
  createdAt: AT,
};

const githubOf = ({ fetchedAt }: { readonly fetchedAt: IsoDateTime | null }): MountGithubState => ({
  mountId: MOUNT,
  projectId: brandId({ value: 'project-payments-api' }),
  revision: 1,
  repository: 'harborline/payments-api',
  host: 'github.com',
  branch: 'goodboy/retry-guard',
  prs: [PR],
  links: [],
  pr: PR,
  linkedIssues: [],
  fetchedAt,
  failedAt: null,
  loading: fetchedAt === null,
  error: null,
  detail: null,
  detailFetchedAt: null,
  detailLoading: false,
  detailError: null,
});

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    sessionExternalTasks: { [SESSION.id]: [TASK] },
    mountGithub: { [MOUNT]: githubOf({ fetchedAt: null }) },
  });
});

afterEach(cleanup);

describe('the linked issues property', () => {
  it('says nothing is linked only once the pull request has been read', () => {
    render(<ResolvesProperty sessionId={SESSION.id} mountId={MOUNT} pr={PR} view={null} canEdit />);
    expect(screen.queryByText('Nothing linked yet')).toBeNull();
    act(() => {
      store.setState({ mountGithub: { [MOUNT]: githubOf({ fetchedAt: AT }) } });
    });
    expect(screen.queryByText('Nothing linked yet')).not.toBeNull();
  });
});
