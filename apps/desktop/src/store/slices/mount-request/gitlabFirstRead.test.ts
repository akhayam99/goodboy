// @vitest-environment node
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../storyHarness')).dbModuleMock({
    findPrSeriesMembership: vi.fn(async () => null),
    listMountPullRequestLinks: vi.fn(async () => []),
    upsertMountPullRequestLink: vi.fn(async () => true),
  }),
);

import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';
import { stageInfoOf } from '../session-view/stageInfoOf';
import { gitlabMrFixture } from './testing/gitlabMrFixture';

const { session, ledgerMount, ledger, relay, invokeCalls } = gitlabMrFixture;

let useAppStore: StoryStore;

const REFUSED = {
  kind: 'host',
  message: 'GitLab refused this request.',
  failureKind: 'denied',
  status: 403,
};

const SILENT = { kind: 'host', message: 'GitLab gave no answer.', failureKind: 'network' };

type AnswerParams = {
  readonly failure: Readonly<Record<string, unknown>> | null;
};

const answerWith = ({ failure }: AnswerParams) =>
  stubStoryInvoke({
    worktree_remote_url: gitlabMrFixture.remoteUrlOf,
    gitlab_get_mr: null,
    gitlab_mr_approval_state: null,
    gitlab_mr_for_branch: () => {
      if (failure !== null) {
        throw failure;
      }
      return null;
    },
  });

const stageReason = (): string => stageInfoOf(useAppStore.getState(), session).reason;

const readGitlab = () => useAppStore.getState().refreshSessionMr(session.id, { force: true });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const seed = gitlabMrFixture.seedState();
  useAppStore.setState({
    ...seed,
    projects: seed.projects.map((project) => ({
      ...project,
      remoteUrl: `git@gitlab.com:acme/${project.name}.git`,
    })),
  });
});

describe('the first read of a GitLab request', () => {
  it('says it checks GitLab only until GitLab answers, a refusal included', async () => {
    answerWith({ failure: REFUSED });
    expect(stageReason()).toBe('checking GitLab');

    await readGitlab();

    expect(useAppStore.getState().mountRequests[ledgerMount]?.fetchedAt).toBeNull();
    expect(stageReason()).toBe("couldn't read GitLab");
  });

  it('keeps a host that gave no answer apart from one that refused', async () => {
    answerWith({ failure: SILENT });

    await readGitlab();

    expect(stageReason()).toBe('GitLab unreachable');
  });

  it('forgets the refusal once GitLab lets it read', async () => {
    answerWith({ failure: REFUSED });
    await readGitlab();
    answerWith({ failure: null });

    await readGitlab();

    expect(stageReason()).not.toContain('GitLab');
  });

  it('asks with the account of the project each branch belongs to', async () => {
    answerWith({ failure: null });

    await readGitlab();

    expect(
      invokeCalls({ command: 'gitlab_mr_for_branch' }).map(({ args }) => [
        args.sourceBranch,
        args.projectId,
      ]),
    ).toEqual([
      ['ak/ledger-core', ledger.id],
      ['ak/notify-relay', relay.id],
    ]);
  });
});
