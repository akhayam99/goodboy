// @vitest-environment happy-dom
import { act, cleanup, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  insertAgent,
  insertOpenQuestion,
  insertSession,
  insertTurnEvent,
  insertWorkspace,
  upsertMountPullRequestLink,
} from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type MountId,
  type MountPullRequestLink,
  type OpenQuestionId,
  type ProviderRunId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  STORY_NOW,
  buildStorySession,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { useWorkspaceAttention } from '../../../../store/slices/session-view/selectors';
import { EMPTY_CHANGED_FILES } from '../../../../test/storyHarness/emptyChangedFiles';
import { aGitStatusOf } from '../../testing/aGitStatusOf';
import { installFakeResizeObserver } from '../../../../test/fakeResizeObserver';
import { WorkspaceBoard } from './WorkspaceBoard';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../../../shared/lib/dbBoot', async () =>
  (await import('../../../../store/storyHarness')).dbBootModuleMock(),
);

const WAIT = { timeout: 10_000 };
const HARBORLINE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const LATE_READ_SQL = 'FROM session_external_tasks t';

type SessionName =
  | 'merged'
  | 'half-closed'
  | 'open'
  | 'asked'
  | 'blocked'
  | 'ghost'
  | 'failed-merged'
  | 'branch'
  | 'plain';

const NAMES: ReadonlyArray<SessionName> = [
  'merged',
  'half-closed',
  'open',
  'asked',
  'blocked',
  'ghost',
  'failed-merged',
  'branch',
  'plain',
];

type NameParams = {
  readonly name: SessionName;
};

type LinkParams = NameParams & {
  readonly state: MountPullRequestLink['state'];
};

type AgentParams = NameParams & {
  readonly status: 'running' | 'failed';
};

const sessionIdOf = ({ name }: NameParams): SessionId =>
  brandId<SessionId>({ value: `session-${name}` });

const mountIdOf = ({ name }: NameParams): MountId => brandId<MountId>({ value: `mount-${name}` });

const agentIdOf = ({ name }: NameParams): AgentId => brandId<AgentId>({ value: `agent-${name}` });

const runIdOf = ({ name }: NameParams): ProviderRunId =>
  brandId<ProviderRunId>({ value: `run-${name}` });

const insertBranch = async ({ name }: NameParams): Promise<void> => {
  await storySqlite().execute(
    `INSERT INTO session_worktrees
       (id, session_id, project_id, worktree_path, branch, parallel_index, mount_name, created_at,
        updated_at)
     VALUES (?, ?, 'project-ledger', ?, ?, 0, 'ledger-core', 1, 1)`,
    [mountIdOf({ name }), sessionIdOf({ name }), `/tmp/ledger-core/${name}`, `goodboy/${name}`],
  );
};

const insertRequest = async ({ name, state }: LinkParams): Promise<void> => {
  await insertBranch({ name });
  await upsertMountPullRequestLink({
    db: storySqlite(),
    sessionId: sessionIdOf({ name }),
    link: {
      id: `link-${name}`,
      mountId: mountIdOf({ name }),
      provider: 'github',
      host: 'github.com',
      repoSlug: 'harborline/ledger-core',
      prNumber: 41,
      headBranch: `goodboy/${name}`,
      baseBranch: 'main',
      url: 'https://github.com/harborline/ledger-core/pull/41',
      state,
      snapshot: {},
      mergedAt: state === 'merged' ? STORY_NOW : null,
      lastObservedAt: STORY_NOW,
      createdAt: STORY_NOW,
      updatedAt: STORY_NOW,
    },
  });
};

const insertWorker = ({ name, status }: AgentParams) =>
  insertAgent(storySqlite(), {
    id: agentIdOf({ name }),
    sessionId: sessionIdOf({ name }),
    ordinal: 0,
    name: 'implementer',
    status,
    providerRunId: runIdOf({ name }),
  });

type Frame = {
  readonly cards: ReadonlyMap<string, string>;
  readonly placeholders: number;
};

const laneOf = ({ card }: { readonly card: Element }): string =>
  card.closest('[data-lane]')?.getAttribute('data-lane') ?? 'nowhere';

const frameOf = (): Frame => ({
  cards: new Map(
    [...document.querySelectorAll('[data-select-id], [data-needs-you-card]')].map(
      (card): [string, string] => [
        card.getAttribute('data-select-id') ?? card.getAttribute('data-needs-you-card') ?? '',
        card.hasAttribute('data-needs-you-card') ? 'needs you' : laneOf({ card }),
      ],
    ),
  ),
  placeholders: document.querySelectorAll('[data-card-placeholder]').length,
});

type LateRead = {
  readonly release: () => void;
  readonly fail: () => void;
  readonly reached: Promise<void>;
};

const holdLateRead = (): LateRead => {
  const db = storySqlite();
  const select = db.select.bind(db);
  let release: () => void = () => undefined;
  let fail: () => void = () => undefined;
  let reach: () => void = () => undefined;
  const gate = new Promise<void>((resolve, reject) => {
    release = resolve;
    fail = () => reject(new Error('folders unreadable'));
  });
  const reached = new Promise<void>((resolve) => {
    reach = resolve;
  });
  vi.spyOn(db, 'select').mockImplementation(async (sql, params) => {
    if (sql.includes(LATE_READ_SQL)) {
      reach();
      await gate;
    }
    return select(sql, params);
  });
  return { release, fail, reached };
};

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  installFakeResizeObserver();
  await resetStoryStore();
  sessionStorage.clear();
  localStorage.clear();
  const db = await openStorySqlite();
  await insertWorkspace({
    db,
    workspace: buildStoryWorkspace({ id: HARBORLINE_ID, name: 'Harborline', slug: 'harborline' }),
  });
  await db.execute(
    `INSERT INTO projects (id, workspace_id, name, root_path, kind, created_at, updated_at)
     VALUES ('project-ledger', ?, 'ledger-core', '/tmp/ledger-core', 'repo', 1, 1)`,
    [HARBORLINE_ID],
  );
  for (const name of NAMES) {
    await insertSession(
      db,
      buildStorySession({
        id: sessionIdOf({ name }),
        workspaceId: HARBORLINE_ID,
        goal: `Session ${name}`,
      }),
    );
  }
  await insertRequest({ name: 'merged', state: 'merged' });
  await insertRequest({ name: 'half-closed', state: 'closed' });
  await insertRequest({ name: 'open', state: 'open' });
  await insertRequest({ name: 'asked', state: 'merged' });
  await insertRequest({ name: 'failed-merged', state: 'merged' });
  await insertBranch({ name: 'blocked' });
  await insertBranch({ name: 'ghost' });
  await insertBranch({ name: 'branch' });
  await insertWorker({ name: 'blocked', status: 'running' });
  await insertWorker({ name: 'ghost', status: 'running' });
  await insertWorker({ name: 'failed-merged', status: 'failed' });
  await insertOpenQuestion(db, {
    id: brandId<OpenQuestionId>({ value: 'question-asked' }),
    sessionId: sessionIdOf({ name: 'asked' }),
    text: 'Round per line or per invoice?',
    suggestedAnswers: [],
    isBlocking: true,
  });
  await insertTurnEvent(db, {
    id: 'event-ask',
    sessionId: sessionIdOf({ name: 'blocked' }),
    agentId: agentIdOf({ name: 'blocked' }),
    event: {
      kind: 'permission_request',
      runId: runIdOf({ name: 'blocked' }),
      toolUseId: 'tool-migrate',
      toolName: 'Bash',
      input: { command: 'pnpm db:migrate' },
      at: STORY_NOW,
    },
  });
  stubStoryInvoke({
    turn_list_live: () => [],
    worktree_changed_files: () => EMPTY_CHANGED_FILES,
    project_git_status: () => aGitStatusOf({ state: 'ready' }),
    repo_identity: () => null,
    budget_rule_list: () => [],
    budget_alerts_list: () => [],
    workflow_list: () => [],
    step_def_list: () => [],
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const openBoard = async () => {
  const late = holdLateRead();
  render(
    <ToastProvider>
      <WorkspaceBoard workspaceId={HARBORLINE_ID} />
    </ToastProvider>,
  );
  let opening: Promise<void> = Promise.resolve();
  await act(async () => {
    opening = store.getState().setCurrentWorkspace({ id: HARBORLINE_ID });
    await late.reached;
  });
  await waitFor(() => expect(frameOf().cards.size).toBeGreaterThan(0), WAIT);
  return { late, opening };
};

describe('the first paint of the Board', () => {
  it('draws a card only where it stays, and the rest once its place is read', async () => {
    const { late, opening } = await openBoard();
    const early = frameOf();
    await act(async () => {
      late.release();
      await opening;
    });
    const settled = frameOf();

    expect(Object.fromEntries(settled.cards)).toEqual({
      'session-merged': 'done',
      'session-half-closed': 'done',
      'session-open': 'review',
      'session-asked': 'needs you',
      'session-blocked': 'needs you',
      'session-ghost': 'building',
      'session-failed-merged': 'done',
      'session-branch': 'building',
      'session-plain': 'building',
    });
    expect(settled.placeholders).toBe(0);
    for (const [id, lane] of early.cards) {
      expect(`${id} ${lane}`).toBe(`${id} ${settled.cards.get(id)}`);
    }
    expect([...early.cards.keys()].sort()).toEqual([
      'session-asked',
      'session-branch',
      'session-plain',
    ]);
    expect(early.placeholders).toBe(6);
  });

  it('counts only what it has read, on the lanes and on the badge', async () => {
    const { late, opening } = await openBoard();
    const badge = renderHook(() =>
      useWorkspaceAttention({
        workspaceId: HARBORLINE_ID,
        sessions: store((state) => state.sessions),
      }),
    );

    expect(badge.result.current.count).toBe(1);
    expect(screen.queryByRole('button', { name: 'Done lane actions' })).toBeNull();
    expect(document.querySelector('[data-lane="review"]')?.getAttribute('aria-busy')).toBe('true');

    await act(async () => {
      late.release();
      await opening;
    });

    expect(badge.result.current.count).toBe(2);
    screen.getByRole('button', { name: 'Done lane actions' });
    expect(document.querySelector('[data-lane="review"]')?.getAttribute('aria-busy')).toBe('false');
  });

  it('draws every card when the late read fails, so nothing stays a placeholder', async () => {
    const { late, opening } = await openBoard();

    await act(async () => {
      late.fail();
      await opening;
    });

    expect(store.getState().workspaceDetailError?.message).toBe('folders unreadable');
    expect(frameOf().placeholders).toBe(0);
    expect(frameOf().cards.size).toBe(NAMES.length);
  });
});
