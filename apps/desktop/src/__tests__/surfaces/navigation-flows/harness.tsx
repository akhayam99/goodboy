import { existsSync, readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { StrictMode } from 'react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  configure,
  fireEvent,
  getConfig,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { ErrorBoundary } from '@goodboy/ui';
import { resetWorktreeStatusCache } from '../../../store/runtime/worktreeStatuses/cache';
import {
  brandId,
  type Agent,
  type BranchCommit,
  type IsoDateTime,
  type Session,
  type SessionId,
  type WorktreeStatus,
} from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  STORY_NOW,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  storySqlite,
  type StoryStore,
} from '../../../store/storyHarness';
import { hydrateOnboardingFromDb } from '../../../features/onboarding/onboardingSettings';
import { CHANGELOG_RELEASES } from '../../../features/changelog/changelogSource';
import type { MountGithubState } from '../../../store/types';
import { seedSessionWithMounts } from '../../helpers/seedSessionWithMounts';
import { pressShortcut } from '../../helpers/pressKey';
import { App } from '../../../App';
import { STORAGE_KEYS } from '../../../shared/lib/storage-keys';
import { openQuestionFor } from '../../../features/workspace/testing/sessionColumn';
import { NORTHWIND, workspaceRows } from './workspace-switch.fixtures';
import { onboardingAnswer } from './onboarding.fixtures';
import { giveSidebarHeight } from '../../../test/giveSidebarHeight';

const SIDEBAR_HEIGHT_PX = 680;

const COMMITS: ReadonlyArray<BranchCommit> = [
  {
    sha: 'b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1',
    shortSha: 'b2c3d4e',
    subject: 'Keep trailing-comma rows in the ledger-core importer',
    author: 'Robin Vale',
    timestamp: 1_787_900_000,
    pushed: false,
    parentSha: 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0',
  },
  {
    sha: 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0',
    shortSha: 'a1b2c3d',
    subject: 'Add a failing importer fixture',
    author: 'Robin Vale',
    timestamp: 1_787_890_000,
    pushed: false,
    parentSha: null,
  },
];

const STATUS: WorktreeStatus = {
  branch: null,
  head: COMMITS[0]?.sha ?? null,
  headSubject: COMMITS[0]?.subject ?? null,
  upstreamDistance: { kind: 'unknown', reason: 'no-upstream' },
  mainDistance: { kind: 'known', ahead: 2, behind: 0 },
  workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
  upstream: null,
  inProgress: null,
};

type UpstreamDistance = WorktreeStatus['upstreamDistance'];

const NOT_PUSHED: UpstreamDistance = { kind: 'unknown', reason: 'no-upstream' };

let upstreamDistanceNow: UpstreamDistance = NOT_PUSHED;

type UpstreamParams = {
  readonly isPushed: boolean;
};

export const setBranchPushed = ({ isPushed }: UpstreamParams): void => {
  upstreamDistanceNow = isPushed ? { kind: 'known', ahead: 0, behind: 0 } : NOT_PUSHED;
  resetWorktreeStatusCache();
};

let changedNow = 0;

type ChangedParams = {
  readonly count: number;
};

export const setChangedFiles = ({ count }: ChangedParams): void => {
  changedNow = count;
  resetWorktreeStatusCache();
};

const BRIDGE: Readonly<Record<string, unknown>> = {
  gh_install_way: 'homebrew',
  gh_install: true,
  worktree_commits: COMMITS,
  worktree_diff: '',
  browser_session_close: { closed: 0, failed: [] },
  browser_session_tab_rows_delete: 0,
  browser_stale_tab_sessions: [],
  checkout_update_base: { base: 'main', checkoutBranch: 'main', commitsPulled: 2 },
  worktree_changed_files: {
    paths: ['src/importer.ts'],
    additions: 12,
    deletions: 3,
    numstat: '12\t3\tsrc/importer.ts',
  },
  history_backups_list: [
    {
      refName: 'refs/goodboy/backup/b-686c2f6c6564676572/1789900000000000000',
      sha: 'a1f3c20aa0000000000000000000000000000000',
      subject: 'Add ledger export endpoint',
      createdAt: 1_789_900_000,
      isLegacy: false,
    },
  ],
  history_graph: {
    baseRef: 'origin/main',
    mergeBase: {
      sha: 'f0e1d2c3b4a5f6e7d8c9b0a1f2e3d4c5b6a7f8e9',
      subject: 'Release 2.14',
      author: 'Robin Vale',
      timestamp: 1_787_880_000,
    },
    mainHead: 'f0e1d2c3b4a5f6e7d8c9b0a1f2e3d4c5b6a7f8e9',
    mainCommits: [],
    behind: 0,
    remoteSha: null,
    files: [],
  },
};

const SELECTS: ReadonlyArray<readonly [RegExp, unknown]> = [
  [/FROM auto_trees\b/, []],
  [/FROM history_plans /, []],
  [/^SELECT value FROM workspace_values WHERE workspace_id = \? AND key = \?$/, []],
  [/FROM voice_(threads|history) /, []],
  [/SELECT MAX\(ordinal\) as max_ordinal FROM session_workflows/, [{ max_ordinal: null }]],
  [/^SELECT \* FROM settings WHERE key = \?$/, []],
];

const INSERTED_AGENT = /^\s*INSERT INTO agents\s*\(([^)]+)\)\s*VALUES/;

const AGENT_BY_ID = /^SELECT \* FROM agents WHERE id = \?$/;

let isEmptyFallback = false;

const insertedAgents = new Map<unknown, Readonly<Record<string, unknown>>>();

const rememberAgent = ({
  sql,
  params,
}: {
  readonly sql: string;
  readonly params: ReadonlyArray<unknown>;
}): void => {
  const columns = INSERTED_AGENT.exec(sql)?.[1];
  if (columns === undefined) {
    return;
  }
  const row = Object.fromEntries(
    columns.split(',').map((column, index) => [column.trim(), params[index] ?? null]),
  );
  insertedAgents.set(row.id, row);
};

const answerSelect = ({
  sql,
  params,
}: {
  readonly sql: string;
  readonly params: ReadonlyArray<unknown>;
}): Promise<unknown> => {
  if (AGENT_BY_ID.test(sql)) {
    const row = insertedAgents.get(params[0]);
    return Promise.resolve(row === undefined ? [] : [row]);
  }
  const scoped = workspaceRows({ sql, params });
  if (scoped !== null) {
    return Promise.resolve(scoped);
  }
  const known = SELECTS.find(([pattern]) => pattern.test(sql));
  if (known !== undefined) {
    return Promise.resolve(known[1]);
  }
  return isEmptyFallback ? Promise.resolve([]) : new Promise<never>(() => undefined);
};

export type BridgeArgs = {
  readonly sql?: string;
  readonly params?: ReadonlyArray<unknown>;
  readonly worktreePath?: string;
  readonly statements?: ReadonlyArray<{
    readonly sql: string;
    readonly params?: ReadonlyArray<unknown>;
  }>;
};

let isOnEmptyDatabase = false;

type DatabaseCommandParams = {
  readonly command: string;
  readonly args: BridgeArgs | undefined;
};

const databaseCommand = ({ command, args }: DatabaseCommandParams): Promise<unknown> | null => {
  switch (command) {
    case 'db_select':
      return storySqlite().select(args?.sql ?? '', args?.params ?? []);
    case 'db_execute':
      return storySqlite().execute(args?.sql ?? '', args?.params ?? []);
    case 'db_exec':
      return storySqlite().exec(args?.sql ?? '');
    case 'db_transaction':
      return storySqlite().transaction({ statements: args?.statements ?? [] });
    default:
      return null;
  }
};

const branchAt = (worktreePath: string | undefined): string | null =>
  Object.values(useAppStore.getState().sessionProjectMounts)
    .flat()
    .find((mount) => mount.worktreePath === worktreePath)?.branch ?? null;

export const bridge = (command: string, args?: BridgeArgs): Promise<unknown> => {
  if (isOnEmptyDatabase) {
    const answered = databaseCommand({ command, args });
    if (answered !== null) {
      return answered;
    }
    const known = onboardingAnswer({ command, args });
    if (known.isHandled) {
      return Promise.resolve(known.value);
    }
  }
  if (command === 'db_select') {
    return answerSelect({ sql: args?.sql ?? '', params: args?.params ?? [] });
  }
  if (command === 'db_execute') {
    rememberAgent({ sql: args?.sql ?? '', params: args?.params ?? [] });
    return Promise.resolve({ rowsAffected: 1 });
  }
  if (command === 'worktree_status') {
    return Promise.resolve({
      ...STATUS,
      upstreamDistance: upstreamDistanceNow,
      workingTree: { ...STATUS.workingTree, unstaged: changedNow, changed: changedNow },
      branch: branchAt(args?.worktreePath),
    });
  }
  if (command in BRIDGE) {
    return Promise.resolve(BRIDGE[command]);
  }
  if (isEmptyFallback && command === 'turn_list_live') {
    return Promise.resolve([]);
  }
  return new Promise<never>(() => undefined);
};

const isBridgeArgs = (value: unknown): value is BridgeArgs =>
  typeof value === 'object' && value !== null;

export const installStoryBridge = (): void => {
  beforeEach(() => {
    storySpies.tauriInvoke.mockImplementation((command?: unknown, args?: unknown) =>
      typeof command === 'string'
        ? bridge(command, isBridgeArgs(args) ? args : undefined)
        : Promise.reject(new Error('A command name is a string')),
    );
  });
};

const LOOP_MARKERS = ['Maximum update depth', '#185', 'getSnapshot should be cached'];

export type Seed = 'pr' | 'issue' | 'switch' | 'switch-idle' | 'empty';

export type Ctx = {
  readonly sessionId: SessionId;
};

export type Door = 'visible' | 'palette';

export type Row = {
  readonly name: string;
  readonly covers: ReadonlyArray<string>;
  readonly door?: Door;
  readonly seed?: Seed;
  readonly setup?: () => void;
  readonly open: (ctx: Ctx) => Promise<void>;
  readonly lands: (ctx: Ctx) => Promise<void>;
};

export const SRC = join(__dirname, '..', '..', '..');

export const namesIn = ({
  source,
  pattern,
}: {
  readonly source: string;
  readonly pattern: RegExp;
}) => Array.from(source.matchAll(pattern), (match) => match[1] ?? '').filter((name) => name !== '');

const sliceIndexSources = (): string =>
  readdirSync(join(SRC, 'store', 'slices'))
    .map((name) => join(SRC, 'store', 'slices', name, 'index.ts'))
    .filter((path) => existsSync(path))
    .map((path) => readFileSync(path, 'utf8'))
    .join('\n');

export const STORE_ACTIONS = Array.from(
  new Set(
    namesIn({
      source: sliceIndexSources(),
      pattern:
        /^\s+(open[A-Z]\w*|setActiveLens|navigate|goToHistory|back|forward|up|toggleContextDrawer)\s*:/gm,
    }),
  ),
).sort();

export let useAppStore: StoryStore;

export let consoleErrors: Array<string> = [];

export let calls: Set<string> = new Set();

export const settle = async (rounds = 4): Promise<void> => {
  for (let round = 0; round < rounds; round += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 25));
    });
  }
};

export const pressBoardKey = async (): Promise<void> => {
  const anchor = await screen.findByRole('button', { name: /^Search or run \(/ });
  anchor.focus();
  pressShortcut({ id: 'place.2' });
  await settle();
};

const traceActions = (): void => {
  const state = useAppStore.getState() as unknown as Record<string, unknown>;
  const traced = Object.fromEntries(
    STORE_ACTIONS.flatMap((name) => {
      const original = state[name];
      if (typeof original !== 'function') {
        return [];
      }
      const wrapped = (...args: ReadonlyArray<unknown>) => {
        calls.add(name);
        return (original as (...inner: ReadonlyArray<unknown>) => unknown)(...args);
      };
      return [[name, wrapped]];
    }),
  );
  useAppStore.setState(traced);
};

const renderApp = (): void => {
  render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  );
};

const NO_SESSION = brandId<SessionId>({ value: 'session-none' });

const bootEmpty = async (): Promise<Ctx> => {
  await openStorySqlite();
  isOnEmptyDatabase = true;
  isEmptyFallback = true;
  useAppStore.setState({
    hydrate: async () => undefined,
    checkForUpdates: async () => undefined,
    changelogReleases: CHANGELOG_RELEASES,
    hydrated: true,
    isShellReady: true,
    bootPhase: 'ready',
  });
  await hydrateOnboardingFromDb();
  traceActions();
  renderApp();
  await waitFor(
    () => expect(screen.getByRole('dialog', { name: 'Goodboy setup' })).toBeDefined(),
    WAIT,
  );
  await settle(6);
  calls = new Set();
  return { sessionId: NO_SESSION };
};

export const boot = async ({ seed }: { readonly seed: Seed }): Promise<Ctx> => {
  giveSidebarHeight({ heightPx: SIDEBAR_HEIGHT_PX });
  isOnEmptyDatabase = false;
  if (seed === 'empty') {
    return bootEmpty();
  }
  const sessionId = seedSessionWithMounts({ useAppStore, hasPr: seed === 'pr' });
  isEmptyFallback = seed === 'switch' || seed === 'switch-idle';
  if (isEmptyFallback) {
    const base = useAppStore.getState();
    useAppStore.setState({
      workspaces: [...base.workspaces, NORTHWIND],
      ...(seed === 'switch-idle' && {
        sessions: base.sessions.map((session): Session =>
          session.state.kind === 'running' || session.state.kind === 'starting'
            ? { ...session, state: { kind: 'idle', lastActivityAt: session.updatedAt } }
            : session,
        ),
        sessionPhaseRuns: Object.fromEntries(
          Object.entries(base.sessionPhaseRuns).map(([id, runs]) => [
            id,
            runs.map((run): Agent =>
              run.status === 'running' ? { ...run, status: 'completed' } : run,
            ),
          ]),
        ),
        agentTurnState: {},
      }),
    });
  }
  const seeded = useAppStore.getState();
  const mount = seeded.sessionProjectMounts[sessionId]?.[0] ?? null;
  const github = seeded.sessionGithub[sessionId] ?? null;
  if (seed === 'pr' && (mount === null || github === null || github.pr === null)) {
    throw new Error('the board seed has no mount carrying a pull request');
  }
  const mountGithub: MountGithubState | null =
    mount === null || github === null || github.pr === null
      ? null
      : {
          ...github,
          mountId: mount.mountId,
          projectId: mount.projectId,
          revision: mount.revision,
          repository: `cascade/${mount.mountName}`,
          host: 'github.com',
          branch: mount.branch,
          prs: [github.pr],
          links: [],
        };
  const mounts = seeded.sessionProjectMounts[sessionId] ?? [];
  useAppStore.setState({
    ...(mount !== null && {
      sessionActiveMount: { ...seeded.sessionActiveMount, [sessionId]: mount.mountId },
    }),
    sessionWorktreeRecords: {
      ...seeded.sessionWorktreeRecords,
      [sessionId]: mounts.map((candidate, index) => ({
        id: `navigation-worktree-${index}`,
        sessionId,
        worktreePath: candidate.worktreePath,
        branch: candidate.branch,
        parallelIndex: index,
        projectId: candidate.projectId,
        mountName: candidate.mountName,
        repoSlug: `cascade/${candidate.mountName}`,
        createdAt: Date.parse(STORY_NOW),
      })),
    },
    ...(mountGithub !== null && {
      mountGithub: { ...seeded.mountGithub, [mountGithub.mountId]: mountGithub },
    }),
    hydrate: async () => undefined,
    checkForUpdates: async () => undefined,
    changelogReleases: CHANGELOG_RELEASES,
    hydrated: true,
    isShellReady: true,
    bootPhase: 'ready',
  });
  traceActions();
  await Promise.all([
    import('../../../app/components/KeepAliveWorkSurface'),
    import('../../../features/workspace/components/StageBoard/WorkspaceBoard'),
    import('../../../features/session/components/SessionDraftPane'),
  ]);
  renderApp();
  await waitFor(() => {
    expect(document.querySelector('[data-shell-rail]')).not.toBeNull();
    expect(screen.queryByTestId('boot-splash-exit')).toBeNull();
  }, WAIT);
  await settle(6);
  calls = new Set();
  return { sessionId };
};

export const click = async (element: HTMLElement): Promise<void> => {
  fireEvent.click(element);
  await settle();
};

export const openObjectMenu = async (element: Element): Promise<void> => {
  fireEvent.contextMenu(element);
  await settle();
};

export const runMenuItem = async (label: RegExp): Promise<void> => {
  if (screen.queryByRole('menuitem', { name: label }) === null) {
    await click(await screen.findByRole('menuitem', { name: 'Open' }));
  }
  await click(await screen.findByRole('menuitem', { name: label }));
};

const backRow = (): HTMLElement | null =>
  document.querySelector<HTMLElement>(
    '[data-level-layer]:not([data-level-layer="workspace"]):not([inert]) [data-level-back] button',
  );

const LEVELS_ABOVE = 2;

export const clickButton = async (name: RegExp | string): Promise<void> => {
  for (let step = 0; step < LEVELS_ABOVE; step += 1) {
    const [visible] = screen.queryAllByRole('button', { name });
    const back = backRow();
    if (visible !== undefined || back === null) {
      break;
    }
    await click(back);
  }
  await click(await screen.findByRole('button', { name }));
};

export const findBackArrow = async (): Promise<HTMLElement> =>
  waitFor(() => {
    const arrow = document.querySelector<HTMLElement>('[data-nav-arrow="back"]');
    expect(arrow).not.toBeNull();
    return arrow!;
  });

export const clickBackArrow = async (): Promise<void> => {
  await click(await findBackArrow());
};

export const terminalDocked = async (): Promise<HTMLElement> =>
  screen.findByRole('region', { name: 'Terminal' }, WAIT);

const LEVEL = '[data-level-layer="session"]';

const sessionTab = (label: RegExp): HTMLElement =>
  within(screen.getByRole('tablist', { name: 'Session pages' })).getByRole('tab', { name: label });

export const sessionLevel = async (): Promise<HTMLElement> => {
  if (document.querySelector(LEVEL) === null) {
    await click(await waitFor(() => sessionTab(/^Context/), WAIT));
  }
  await waitFor(() => expect(document.querySelector(LEVEL)).not.toBeNull(), WAIT);
  const level = document.querySelector<HTMLElement>(LEVEL);
  if (level === null) {
    throw new Error('the session shows no Projects and Linked cards');
  }
  return level;
};

export const openCrumb = async (label: RegExp): Promise<void> => {
  if (label.test('Branch')) {
    if (document.querySelector(`${LEVEL} [data-worktree-current]`)) {
      return;
    }
    const level = within(await sessionLevel());
    const projects = within(level.getByRole('group', { name: 'Projects' }));
    const [first] = projects.getAllByRole('button').filter((row) => row.closest('li') !== null);
    if (first === undefined) {
      throw new Error('the session level lists no worktree');
    }
    await click(first);
    return;
  }
  await click(await waitFor(() => sessionTab(label), WAIT));
};

export const branchPageReady = (): Promise<void> =>
  waitFor(
    () =>
      expect(
        screen
          .getByRole('tablist', { name: 'Branch pages' })
          .querySelector('[aria-selected="true"]'),
      ).not.toBeNull(),
    WAIT,
  );

export const openWorktreeEntry = async (name: RegExp): Promise<void> => {
  await openCrumb(/Branch/);
  await branchPageReady();
  await click(await findSection(name));
};

export const openWorktreeMenu = async (): Promise<void> => {
  const level = await sessionLevel();
  const trigger = level.querySelector<HTMLElement>('[data-worktree-actions] button');
  const row = trigger?.closest('[data-worktree-actions]')?.parentElement ?? null;
  if (row === null) {
    throw new Error('the current branch row draws no menu button');
  }
  fireEvent.contextMenu(row);
  await settle();
};

const ARCHIVED_AT = brandId<IsoDateTime>({ value: '2026-10-20T09:00:00.000Z' });

type ArchiveParams = {
  readonly sessionId: string;
};

export const archiveSession = ({ sessionId }: ArchiveParams): void => {
  useAppStore.setState((state) => ({
    sessions: state.sessions.map((candidate) =>
      candidate.id === sessionId ? { ...candidate, archivedAt: ARCHIVED_AT } : candidate,
    ),
  }));
};

export const openPalette = async (label: RegExp, query?: string): Promise<void> => {
  await clickButton(/^Search or run \(/);
  if (query !== undefined) {
    const input = await screen.findByRole('combobox', { name: /search/i });
    fireEvent.change(input, { target: { value: query } });
    await settle();
  }
  const option = await screen.findByRole('option', { name: label });
  fireEvent.mouseDown(option);
  await settle();
};

export const WAIT = { timeout: 5_000 };

export const shownAll = (selector: string): ReadonlyArray<Element> =>
  [...document.querySelectorAll(selector)].filter(
    (node) => node.closest('[style*="display: none"]') === null,
  );

export const visible = async (role: string, name: RegExp | string): Promise<void> => {
  expect(await screen.findByRole(role, { name }, WAIT)).toBeDefined();
};

const SESSION_TAB_NAMES: ReadonlySet<string> = new Set(['Runs', 'Artifacts', 'Context']);

export const heading = (name: RegExp | string): Promise<void> =>
  typeof name === 'string' && SESSION_TAB_NAMES.has(name)
    ? tabSelected(name)()
    : visible('heading', name);

export const tabSelected = (label: string) => async (): Promise<void> => {
  await waitFor(
    () => expect(sessionTab(new RegExp(`^${label}`)).getAttribute('aria-selected')).toBe('true'),
    WAIT,
  );
};

export const studio = async (title: string): Promise<void> => {
  await waitFor(
    () =>
      expect(
        document.querySelector(`[data-studio-frame][data-studio-title="${title}"]`),
      ).not.toBeNull(),
    WAIT,
  );
};

export const settingsPage = async (): Promise<void> => {
  await visible('button', /^Back to app/);
  expect(document.querySelector('[data-studio-frame][data-studio="settings"]')).not.toBeNull();
  expect(document.querySelector('[data-studio-band]')).not.toBeNull();
  expect(document.querySelector('[data-shell-rail] [inert]')).toBeNull();
};

export const workspacePage = async (): Promise<void> => {
  await studio('Workspace');
};

export const workspaceTab = (name: string) => async (): Promise<void> => {
  await studio('Workspace');
  await waitFor(
    () =>
      expect(
        screen.getByRole('tab', { name: new RegExp(`^${name}`) }).getAttribute('aria-selected'),
      ).toBe('true'),
    WAIT,
  );
};

export const paletteToConnections = async (): Promise<void> => {
  await openPalette(/^Accounts/, 'Accounts');
};

export const lens = (lensName: string | null) => async (ctx: Ctx) => {
  await waitFor(
    () => expect(useAppStore.getState().activeLens[ctx.sessionId] ?? null).toBe(lensName),
    WAIT,
  );
};

type BranchTabName = 'pr' | 'comments' | 'files' | 'commits' | 'checks';

const BRANCH_TAB_LABEL: Readonly<Record<BranchTabName, RegExp>> = {
  pr: /^(?:Pull|Merge) request/,
  comments: /^Comments/,
  files: /^Changes/,
  commits: /^Commits/,
  checks: /^Checks/,
};

export const getSection = (name: RegExp): HTMLElement =>
  within(screen.getByRole('tablist', { name: 'Branch pages' })).getByRole('tab', { name });

export const sectionLabels = (): ReadonlyArray<string> =>
  within(screen.getByRole('tablist', { name: 'Branch pages' }))
    .getAllByRole('tab')
    .map((tab) => {
      const text = tab.textContent ?? '';
      const count = tab.querySelector('[data-tab-count]')?.textContent ?? '';
      return text.slice(0, text.length - count.length);
    });

export const findSection = (name: RegExp): Promise<HTMLElement> =>
  waitFor(() => getSection(name), WAIT);

export const branchTab = (tab: BranchTabName) => async (ctx: Ctx) => {
  await lens('branch')(ctx);
  await waitFor(() => {
    expect(useAppStore.getState().branchTab[ctx.sessionId]).toBe(tab);
    expect(getSection(BRANCH_TAB_LABEL[tab]).getAttribute('aria-selected')).toBe('true');
  }, WAIT);
};

export const changesTab = async (ctx: Ctx): Promise<void> => {
  await branchTab('files')(ctx);
  expect(await screen.findByRole('button', { name: /^Against / })).toBeDefined();
};

export const both =
  (...checks: ReadonlyArray<(ctx: Ctx) => Promise<void>>) =>
  async (ctx: Ctx) => {
    for (const check of checks) {
      await check(ctx);
    }
  };

const FOREIGN_CONTROLS: ReadonlyArray<RegExp> = [
  /^Edit commits/,
  /^PR #\d+/,
  /^Open in Comments/,
  /^Fix \d+ notes?$/,
  /^Rewrite and push/,
];

const expectOwnControlsOnly = ({ sessionId }: Ctx): void => {
  const layer = useAppStore.getState().activeLens[sessionId] ?? null;
  const header = document.querySelector('[data-slot="pane-header"]');
  if (layer !== 'branch' || header === null) {
    return;
  }
  expect(document.querySelectorAll('[data-branch-primary]').length).toBeLessThanOrEqual(1);
  const names = within(document.body)
    .queryAllByRole('button')
    .map((button) => button.getAttribute('aria-label') ?? button.textContent ?? '');
  expect(names.filter((name) => FOREIGN_CONTROLS.some((pattern) => pattern.test(name)))).toEqual(
    [],
  );
};

type LensRow = {
  readonly label: string;
  readonly note?: string;
  readonly lens: string | null;
  readonly seed?: Seed;
  readonly beforeOpen?: (ctx: Ctx) => void;
  readonly lands: (ctx: Ctx) => Promise<void>;
};

const overviewLands = async (): Promise<void> =>
  expect((await screen.findByTestId('overview-title')).closest('h1')).not.toBeNull();

export const CRUMB_ROWS: ReadonlyArray<LensRow> = [
  { label: 'Overview', lens: null, lands: overviewLands },
  { label: 'Branch', lens: 'branch', lands: branchTab('pr') },
  { label: 'Runs', lens: 'workflows', lands: tabSelected('Runs') },
  { label: 'Artifacts', lens: 'plans', lands: tabSelected('Artifacts') },
  { label: 'Context', lens: 'context', lands: tabSelected('Context') },
];

export const LENS_ROWS: ReadonlyArray<LensRow> = [
  { label: 'Overview', lens: null, lands: overviewLands },
  { label: 'Runs', lens: 'workflows', lands: tabSelected('Runs') },
  { label: 'Artifacts', lens: 'plans', lands: tabSelected('Artifacts') },
  { label: 'Comments', lens: 'branch', lands: branchTab('comments') },
  { label: 'Changes', lens: 'branch', lands: changesTab },
  {
    label: 'Pull request',
    lens: 'branch',
    lands: both(branchTab('pr'), () => heading(/Stop retried webhooks/)),
  },
  {
    label: 'Pull request',
    note: 'no pull request yet',
    lens: 'branch',
    seed: 'issue',
    lands: branchTab('pr'),
  },
];

export const openBranchFiles = async (): Promise<void> => {
  await openCrumb(/^Branch/);
  await click(await findSection(/^Changes/));
};

const expectNoCrash = (): void => {
  expect(
    consoleErrors.filter((line) => LOOP_MARKERS.some((marker) => line.includes(marker))),
  ).toEqual([]);
  expect(screen.queryByText('Something went wrong')).toBeNull();
};

export const installNavigationHooks = (): void => {
  const defaultTimeout = getConfig().asyncUtilTimeout;
  beforeAll(async () => {
    configure({ asyncUtilTimeout: WAIT.timeout });
    useAppStore = await importStore();
    await Promise.all([
      import('../../../features/branch/components/BranchPage'),
      import('../../../features/settings/components/SettingsStudio'),
      import('../../../app/components/HelpStudio'),
      import('../../../features/workspace/components/WorkspaceLinkStudio'),
      import('../../../features/workflows/components/WorkflowsPanel'),
      import('../../../features/inbox/components/InboxStudio'),
      import('../../../features/impact/components/ImpactStudio'),
      import('../../../features/notifications/components/NotificationsStudio'),
      import('../../../features/workspace-chat/components/ChatStudio'),
      import('../../../store/runtime/auto/startAutoRuntime'),
      import('../../../features/companion/commandExecutor'),
      import('../../../features/companion/projections/startCompanionProjections'),
    ]);
  }, STORE_IMPORT_TIMEOUT_MS);
  beforeEach(async () => {
    await resetStoryStore();
    localStorage.removeItem(STORAGE_KEYS.sessionRailTreeOpen);
    consoleErrors = [];
    insertedAgents.clear();
    calls = new Set();
    const logError = console.error;
    vi.spyOn(console, 'error').mockImplementation((...args: ReadonlyArray<unknown>) => {
      consoleErrors.push(args.map(String).join(' '));
      logError(...args);
    });
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });
  afterAll(() => {
    configure({ asyncUtilTimeout: defaultTimeout });
  });
};

type RunParams = {
  readonly rows: ReadonlyArray<Row>;
};

export const runNavigationRows = ({ rows }: RunParams): void => {
  describe('navigation entries render their destination on the real store', () => {
    it.each(rows.map((row) => [row.name, row] as const))(
      '%s',
      async (_name, row) => {
        row.setup?.();
        const ctx = await boot({ seed: row.seed ?? 'pr' });

        try {
          await row.open(ctx);
          await row.lands(ctx);
        } finally {
          setBranchPushed({ isPushed: false });
          setChangedFiles({ count: 0 });
        }
        expectOwnControlsOnly(ctx);

        const tracedActions = row.covers.filter((token) => STORE_ACTIONS.includes(token));
        expect(tracedActions.filter((name) => !calls.has(name))).toEqual([]);
        expectNoCrash();
      },
      30_000,
    );
  });
};
