// @vitest-environment node
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GhResult } from '@goodboy/core/github';
import {
  brandId,
  type MountId,
  type ProjectId,
  type SessionId,
  type SessionProjectMount,
} from '@goodboy/types';
import { aProject, aSession } from '@goodboy/types/testing';

const h = vi.hoisted(() => ({
  run: vi.fn<(args: ReadonlyArray<string>, options: unknown) => Promise<GhResult>>(),
}));

vi.mock('../../../../features/integrations/github/github', () => ({
  tauriGhRunner: { run: h.run },
}));

import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../storyHarness';
import { conversationCommentsOf } from './conversationCommentsOf';
import { conversationOf } from './conversationOf';

const PROJECT_ID = brandId<ProjectId>({ value: 'project-payments-api' });

const TARGET = {
  sessionId: brandId<SessionId>({ value: 'session-credit-once' }),
  mountId: brandId<MountId>({ value: 'mount-payments-api' }),
  prNumber: 318,
};

const MOUNT: SessionProjectMount = {
  mountId: TARGET.mountId,
  sessionId: TARGET.sessionId,
  projectId: PROJECT_ID,
  mountName: 'payments-api',
  worktreePath: '/worktrees/payments-api',
  lastWorktreePath: '/worktrees/payments-api',
  repoRoot: '/repos/payments-api',
  branch: 'hl/credit-once',
  baseBranch: null,
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
};

type RawComment = {
  readonly id: number;
  readonly body: string;
};

const DANA: RawComment = { id: 1, body: 'Does this also cover refunds?' };

type RawParams = {
  readonly comment: RawComment;
};

const rawOf = ({ comment }: RawParams) => ({
  ...comment,
  user: { login: 'dana-r', avatar_url: null },
  created_at: '2026-09-28T09:00:00Z',
  html_url: `https://github.com/harborline/payments-api/pull/318#issuecomment-${comment.id}`,
});

type AnswerParams = {
  readonly data: unknown;
};

const okOf = ({ data }: AnswerParams): GhResult => ({
  stdout: JSON.stringify(data),
  stderr: '',
  exitCode: 0,
});

type RefusedParams = {
  readonly stderr: string;
};

const refusedOf = ({ stderr }: RefusedParams): GhResult => ({ stdout: '', stderr, exitCode: 1 });

const LOST = 'read tcp 10.0.0.4:443: connection reset by peer';
const DENIED = 'GraphQL: Resource not accessible by personal access token';

let listed: ReadonlyArray<RawComment>;
let readFailure: string | null;
let nextRefusal: string | null;
let bodies: ReadonlyArray<string>;

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  listed = [DANA];
  readFailure = null;
  nextRefusal = null;
  bodies = [];
  h.run.mockReset();
  h.run.mockImplementation(async (args) => {
    const body = args.find((arg) => arg.startsWith('body='))?.slice('body='.length);
    if (body === undefined) {
      return readFailure === null
        ? okOf({ data: listed.map((comment) => rawOf({ comment })) })
        : refusedOf({ stderr: readFailure });
    }
    bodies = [...bodies, body];
    if (nextRefusal !== null) {
      const stderr = nextRefusal;
      nextRefusal = null;
      return refusedOf({ stderr });
    }
    return okOf({ data: rawOf({ comment: { id: 2, body } }) });
  });
  useAppStore.setState({
    sessions: [aSession({ id: TARGET.sessionId })],
    projects: [aProject({ id: PROJECT_ID, name: 'payments-api', rootPath: MOUNT.repoRoot })],
    sessionProjectMounts: { [TARGET.sessionId]: [MOUNT] },
    sessionActiveMount: { [TARGET.sessionId]: TARGET.mountId },
    sessionActiveProject: { [TARGET.sessionId]: PROJECT_ID },
    mountGithub: {
      [TARGET.mountId]: {
        mountId: TARGET.mountId,
        projectId: PROJECT_ID,
        revision: 1,
        repository: 'harborline/payments-api',
        host: 'github.com',
        branch: MOUNT.branch,
        prs: [],
        links: [],
        pr: null,
        linkedIssues: [],
        fetchedAt: null,
        failedAt: null,
        loading: false,
        error: null,
        detail: null,
        detailFetchedAt: null,
        detailLoading: false,
        detailError: null,
      },
    },
  });
});

const now = () => conversationOf({ state: useAppStore.getState(), ...TARGET });

type WriteParams = {
  readonly text: string;
};

const write = ({ text }: WriteParams): void =>
  useAppStore.getState().setConversationDraft({ ...TARGET, draft: { text, reply: null } });

const send = () => useAppStore.getState().sendConversationComment(TARGET);

describe('a comment that goes to the host', () => {
  it('is sent once for a double press, and clears the box', async () => {
    await useAppStore.getState().loadConversation(TARGET);
    write({ text: 'It covers refunds too.' });

    await Promise.all([send(), send()]);

    expect(bodies).toHaveLength(1);
    expect(now()).toMatchObject({ draft: { text: '' }, send: { kind: 'idle' } });
  });

  it('shows once, before and after the host lists it', async () => {
    await useAppStore.getState().loadConversation(TARGET);
    write({ text: 'It covers refunds too.' });
    await send();

    const ids = () => conversationCommentsOf({ conversation: now() }).map(({ id }) => id);
    expect(ids()).toEqual(['1', '2']);
    expect(now().sent).toHaveLength(1);

    listed = [DANA, { id: 2, body: bodies[0] ?? '' }];
    await useAppStore.getState().loadConversation(TARGET);

    expect(ids()).toEqual(['1', '2']);
    expect(now().sent).toEqual([]);
  });

  it('keeps the text and the reason when the host refuses, and Retry sends it', async () => {
    await useAppStore.getState().loadConversation(TARGET);
    write({ text: 'It covers refunds too.' });
    nextRefusal = DENIED;
    await send();

    expect(now()).toMatchObject({
      draft: { text: 'It covers refunds too.' },
      send: { kind: 'failed', message: DENIED },
    });

    await send();
    expect(bodies).toHaveLength(2);
    expect(now().draft.text).toBe('');
  });

  it('never sends twice when the answer got lost but the comment arrived', async () => {
    await useAppStore.getState().loadConversation(TARGET);
    write({ text: 'It covers refunds too.' });
    nextRefusal = LOST;
    await send();
    listed = [DANA, { id: 7, body: bodies[0] ?? '' }];

    await send();

    expect(bodies).toHaveLength(1);
    expect(now()).toMatchObject({ draft: { text: '' }, send: { kind: 'idle' }, attempt: null });
  });

  it('sends nothing again while nobody can tell if it arrived', async () => {
    await useAppStore.getState().loadConversation(TARGET);
    write({ text: 'It covers refunds too.' });
    nextRefusal = LOST;
    await send();
    readFailure = LOST;

    await send();

    expect(bodies).toHaveLength(1);
    expect(now()).toMatchObject({
      draft: { text: 'It covers refunds too.' },
      send: { kind: 'failed' },
    });
  });

  it('does not take an older comment with the same words for the new one', async () => {
    write({ text: 'Thanks' });
    listed = [{ id: 1, body: 'Thanks' }];
    await useAppStore.getState().loadConversation(TARGET);
    nextRefusal = LOST;
    await send();

    await send();

    expect(bodies).toHaveLength(2);
  });

  it('says that the first text arrived when the person changed it before Retry', async () => {
    await useAppStore.getState().loadConversation(TARGET);
    write({ text: 'It covers refunds too.' });
    nextRefusal = LOST;
    await send();
    listed = [DANA, { id: 7, body: bodies[0] ?? '' }];
    write({ text: 'It covers refunds too. And chargebacks.' });

    await send();

    expect(bodies).toHaveLength(1);
    expect(now()).toMatchObject({
      draft: { text: 'It covers refunds too. And chargebacks.' },
      send: { kind: 'failed', message: expect.stringContaining('did arrive') },
    });
  });

  it('sends nothing for blanks, and reads first when nothing was read yet', async () => {
    write({ text: '  ' });
    await send();
    expect(bodies).toEqual([]);

    write({ text: 'Hello' });
    readFailure = LOST;
    await send();
    expect(bodies).toEqual([]);
    expect(now().draft.text).toBe('Hello');
  });
});

describe('reading the conversation', () => {
  it('keeps the latest answer and drops a late one', async () => {
    let open: (result: GhResult) => void = () => undefined;
    h.run.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          open = resolve;
        }),
    );
    const slow = useAppStore.getState().loadConversation(TARGET);
    listed = [DANA, { id: 3, body: 'Good point' }];
    await useAppStore.getState().loadConversation(TARGET);

    open(okOf({ data: [] }));
    await slow;

    expect(now().comments).toHaveLength(2);
  });

  it('keeps what it read when the next read fails', async () => {
    await useAppStore.getState().loadConversation(TARGET);
    readFailure = LOST;

    await useAppStore.getState().loadConversation(TARGET);

    expect(now().comments?.map((comment) => comment.id)).toEqual(['1']);
    expect(now()).toMatchObject({ error: LOST, isLoading: false });
  });
});
