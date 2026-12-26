// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  brandId,
  type IsoDateTime,
  type MountId,
  type ProjectId,
  type SessionExternalTask,
  type SessionId,
  type SessionProjectMount,
  type WorkspaceId,
} from '@goodboy/types';
import { aProject, aSession, aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { MountGithubState } from '../../../../store/types';
import { ToastProvider } from '../../../../shared/components/Toast';
import { WriteReview } from './index';

const SESSION_ID = brandId<SessionId>({ value: 'session-write-review-page' });
const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const PROJECT_ID = brandId<ProjectId>({ value: 'project-payments' });
const MOUNT_ID = brandId<MountId>({ value: 'mount-payments' });
const STAMP = brandId<IsoDateTime>({ value: '2026-11-20T09:00:00.000Z' });
const REPO = 'harborline/payments-api';
const GONE = 318;
const OPEN = 322;

const session = aSession({ id: SESSION_ID, workspaceId: WORKSPACE_ID });

const mount: SessionProjectMount = {
  mountId: MOUNT_ID,
  sessionId: SESSION_ID,
  projectId: PROJECT_ID,
  mountName: 'payments-api',
  worktreePath: '/tmp/harborline/payments-api',
  lastWorktreePath: null,
  repoRoot: '/tmp/harborline/payments-api',
  branch: 'hl/review-credits',
  baseBranch: 'main',
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
};

const github: MountGithubState = {
  mountId: MOUNT_ID,
  projectId: PROJECT_ID,
  revision: 1,
  repository: REPO,
  host: 'github.com',
  branch: 'hl/review-credits',
  prs: [],
  links: [],
  pr: null,
  linkedIssues: [],
  fetchedAt: STAMP,
  failedAt: null,
  loading: false,
  error: null,
  detail: null,
  detailFetchedAt: null,
  detailLoading: false,
  detailError: null,
};

type LinkParams = {
  readonly number: number;
};

const linkOf = ({ number }: LinkParams): SessionExternalTask => ({
  sessionId: SESSION_ID,
  provider: 'github',
  externalId: String(number),
  identifier: `#${number}`,
  url: `https://github.com/${REPO}/pull/${number}`,
  title: 'Linked request',
  createdAt: STAMP,
});

type DiffArgs = {
  readonly pr?: number;
};

let useAppStore: StoryStore;
let requestedDiffs: Array<number | undefined> = [];

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  requestedDiffs = [];
  stubStoryInvoke({
    db_select: [],
    gh_pr_diff: async ({ pr }: DiffArgs = {}) => {
      requestedDiffs.push(pr);
      if (pr === GONE) {
        throw new Error('HTTP 404: Not Found');
      }
      return pr === OPEN ? OPEN_PATCH : '';
    },
  });
  useAppStore.setState({
    sessions: [session],
    workspaces: [aWorkspace({ id: WORKSPACE_ID })],
    projects: [aProject({ id: PROJECT_ID, workspaceId: WORKSPACE_ID })],
    sessionProjectMounts: { [SESSION_ID]: [mount] },
    mountGithub: { [MOUNT_ID]: github },
    sessionExternalTasks: {
      [SESSION_ID]: [linkOf({ number: GONE }), linkOf({ number: OPEN })],
    },
  });
});

afterEach(cleanup);

const OPEN_PATCH = ['settle.ts', 'refund.ts']
  .map((name) =>
    [
      `diff --git a/src/${name} b/src/${name}`,
      'index 8e4b7d0..5d2e8b1 100644',
      `--- a/src/${name}`,
      `+++ b/src/${name}`,
      '@@ -1,1 +1,1 @@',
      '-const total = sum(rows);',
      '+const total = roundCents(sum(rows));',
      '',
    ].join('\n'),
  )
  .join('');

describe('Write review on the page', () => {
  it('shows the files, marks what you viewed apart from Changes, and adds a comment to the review', async () => {
    const addReviewDraft = vi.fn(() => new Promise<never>(() => undefined));
    useAppStore.setState({
      addReviewDraft,
      sessionExternalTasks: { [SESSION_ID]: [linkOf({ number: OPEN })] },
    });
    render(
      <ToastProvider>
        <WriteReview session={session} />
      </ToastProvider>,
    );

    const files = await screen.findByRole('navigation', { name: 'Changed files' });
    within(files).getByText('refund.ts');
    screen.getByRole('tab', { name: '2 left' });
    expect(screen.queryByRole('tab', { name: 'All files' })).toBeNull();
    fireEvent.click(screen.getAllByRole('checkbox', { name: 'Viewed' })[0] ?? document.body);
    screen.getByRole('tab', { name: '1 left' });
    expect(
      Object.keys(localStorage).filter((key) => key.includes(`review:github:${OPEN}`)),
    ).toHaveLength(1);

    fireEvent.keyDown(screen.getByRole('button', { name: 'Comment on new line 1' }), {
      key: 'Enter',
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'Draft on line 1' }), {
      target: { value: 'Round once' },
    });
    expect(screen.queryByRole('button', { name: 'Fix now' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Add to review' }));

    await waitFor(() =>
      expect(addReviewDraft).toHaveBeenCalledWith(expect.objectContaining({ body: 'Round once' })),
    );
  });

  it('keeps the request choice when the diff of the picked request fails to load', async () => {
    render(
      <ToastProvider>
        <WriteReview session={session} />
      </ToastProvider>,
    );

    await screen.findByRole('button', { name: 'Retry' });
    const choice = screen.getByRole('tablist', { name: 'Review goes to' });
    fireEvent.click(within(choice).getByRole('tab', { name: new RegExp(`#${OPEN}`) }));

    await waitFor(() => expect(requestedDiffs).toEqual([GONE, OPEN]));
    expect(useAppStore.getState().reviewSubmission[SESSION_ID]?.chosenTarget).toMatchObject({
      repo: REPO,
      prNumber: OPEN,
    });
  });
});
