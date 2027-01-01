import { join } from 'node:path';
import { chmodSync, rmSync, writeFileSync } from 'node:fs';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { listAgentQueuedMessages, setSetting } from '@goodboy/db';
import { TEST_NOW } from '@goodboy/types/testing';
import { cleanUpEverywhere } from '../test/folderWalk/cleanUpEverywhere';
import { createFolderWalkKit, type WalkAgent } from '../test/folderWalk/createFolderWalkKit';
import { openWalkDisk, type WalkDisk } from '../test/folderWalk/openWalkDisk';
import { startRustHalf, type RustHalf } from '../test/folderWalk/startRustHalf';
import { summarizerQueues } from './slices/turn/turnHelpers';
import { startFolderVersions } from './slices/file-versions/startFolderVersions';
import { fileVersionsFolderBegin } from '../features/file-versions/fileVersions';
import { convertFirstLaps } from './slices/bootstrap/convertFirstLaps';
import {
  bootstrapPhaseKey,
  freshBootstrapPhase,
  serializeBootstrapPhase,
} from './slices/bootstrap/phase';
import {
  importStore,
  rowsOf,
  STORE_IMPORT_TIMEOUT_MS,
  storySqlite,
  type StoryStore,
} from './storyHarness';

vi.mock('@tauri-apps/api/core', async () => (await import('./storyHarness')).tauriCoreModuleMock());
vi.mock('@tauri-apps/api/event', async () =>
  (await import('./storyHarness')).tauriEventModuleMock(),
);
vi.mock('../shared/lib/db', async () => (await import('./storyHarness')).sqliteDbLibModuleMock());
vi.mock('../features/chat/turn', async () => (await import('./storyHarness')).turnModuleMock());
vi.mock('../features/permissions/permissions', async () =>
  (await import('./storyHarness')).permissionsModuleMock(),
);
vi.mock('../features/providers/providers', async () =>
  (await import('./storyHarness')).providersModuleMock(),
);
vi.mock('../features/providers/routing', async () =>
  (await import('./storyHarness')).routingModuleMock(),
);
vi.mock('../features/budget/budget', async () =>
  (await import('./storyHarness')).budgetModuleMock(),
);
vi.mock('../features/plans/plans', async () => (await import('./storyHarness')).plansModuleMock());

const BINARY = process.env['GOODBOY_FOLDER_WALK_BIN'] ?? '';
const WALK_MS = 120_000;

describe.runIf(BINARY !== '')('the folder walk, on the real store and the real Rust', () => {
  let useAppStore: StoryStore;
  let disk: WalkDisk;
  let rust: RustHalf;
  let kit: ReturnType<typeof createFolderWalkKit>;

  beforeAll(async () => {
    useAppStore = await importStore();
    disk = openWalkDisk();
    rust = startRustHalf({ binary: BINARY, env: disk.env });
    kit = createFolderWalkKit({ useAppStore, disk, rust });
  }, STORE_IMPORT_TIMEOUT_MS);

  afterAll(async () => {
    await rust.stop();
    disk.close();
  });

  beforeEach(() => kit.reset());

  afterEach(async () => {
    await vi.waitFor(() => expect(summarizerQueues.size).toBe(0));
    await kit.settle();
  });

  type UndoParams = Readonly<{ agent: WalkAgent; root: string }>;

  const undoLastTurn = async ({ agent, root }: UndoParams) => {
    const [turn] = await kit.turnsOf(agent);
    return useAppStore.getState().restoreFolderChange({
      sessionId: agent.sessionId,
      folderPath: root,
      runId: turn?.runId ?? '',
      isForced: false,
    });
  };

  it(
    'a new project: two sessions write one after the other, and each reply goes back',
    async () => {
      const { workspaceId, projectId, root } = await kit.newProject({ name: 'harborline' });
      expect(kit.projectOf({ projectId })).toMatchObject({ kind: 'folder', rootPath: root });
      expect(disk.filesOf({ folder: root })).toEqual({});
      const boats = await kit.startAgent({ workspaceId, goal: 'List our boats' });
      const prices = await kit.startAgent({ workspaceId, goal: 'Add the prices' });
      let letGo: () => void = () => undefined;
      const held = new Promise<void>((resolve) => {
        letGo = resolve;
      });

      const first = kit.send({
        agent: boats,
        text: 'Write the page',
        work: async ({ workingDir }) => {
          disk.write({ folder: workingDir, files: { 'boats.md': 'Aurora' } });
          await held;
        },
      });
      await vi.waitFor(() => expect(kit.live.size).toBe(1));
      const second = kit.send({
        agent: prices,
        text: 'Add prices',
        work: ({ workingDir }) =>
          disk.write({
            folder: workingDir,
            files: { 'boats.md': 'Aurora, 40', 'prices.md': '40' },
          }),
      });
      await vi.waitFor(() =>
        expect(useAppStore.getState().agentWriterWait[prices.agentId]).toMatchObject({
          blockedPath: root,
          blockedBy: boats.agentId,
        }),
      );
      await expect(
        useAppStore.getState().restoreFolderChange({
          sessionId: boats.sessionId,
          folderPath: root,
          runId: crypto.randomUUID(),
          isForced: false,
        }),
      ).rejects.toThrow('Write the page is writing in harborline. Undo once that turn ends.');
      letGo();
      await Promise.all([first, second]);

      expect(disk.filesOf({ folder: root })).toEqual({
        'boats.md': 'Aurora, 40',
        'prices.md': '40',
      });
      expect((await undoLastTurn({ agent: prices, root })).status).toBe('restored');
      expect(disk.filesOf({ folder: root })).toEqual({ 'boats.md': 'Aurora' });
      expect((await undoLastTurn({ agent: boats, root })).status).toBe('restored');
      expect(disk.filesOf({ folder: root })).toEqual({});
      expect(await rowsOf({ sql: 'SELECT id FROM session_worktrees' })).toEqual([]);
    },
    WALK_MS,
  );

  it(
    'Track, Publish to an empty repository, and the old session goes on on a branch',
    async () => {
      const { workspaceId, projectId, root } = await kit.newProject({ name: 'ledger-core' });
      const agent = await kit.startAgent({ workspaceId, goal: 'Start the ledger' });
      await kit.send({
        agent,
        text: 'Write the page',
        work: ({ workingDir }) =>
          disk.write({
            folder: workingDir,
            files: {
              'README.md': '# ledger-core',
              '.env': 'TOKEN=northwind',
              '.env.example': 'TOKEN=',
              'notes.txt': 'private',
            },
          }),
      });
      await useAppStore.getState().trackFolderWithGit({ projectId, include: [] });
      expect(kit.projectOf({ projectId }).kind).toBe('folder');
      disk.write({ folder: root, files: { 'src/index.ts': 'export {};', 'draft.txt': 'mine' } });
      const bare = disk.openBare({ name: 'ledger-core' });

      const published = await kit.publishTo({
        projectId,
        url: bare.url,
        leaveOut: ['draft.txt'],
      });

      expect(published).toEqual({ kind: 'published', remoteUrl: bare.url });
      expect(
        disk.git({ cwd: bare.path, args: ['ls-tree', '-r', '--name-only', 'main'] }).split('\n'),
      ).toEqual(['.env.example', '.gitignore', 'README.md', 'notes.txt', 'src/index.ts']);
      expect(kit.projectOf({ projectId })).toMatchObject({
        kind: 'repo',
        remoteUrl: 'git.acme.test/ledger-core',
      });
      expect(
        await rowsOf({ sql: "SELECT value FROM project_values WHERE key = 'folder.git'" }),
      ).toEqual([]);

      let place = '';
      await kit.send({
        agent,
        text: 'Add the totals',
        work: ({ workingDir }) => {
          place = workingDir;
          disk.write({ folder: workingDir, files: { 'totals.md': '0' } });
        },
      });
      expect(place).not.toBe(root);
      expect(disk.git({ cwd: place, args: ['rev-parse', '--abbrev-ref', 'HEAD'] })).not.toBe(
        'main',
      );
      expect(Object.keys(disk.filesOf({ folder: root }))).toContain('draft.txt');
      expect(disk.filesOf({ folder: root })['totals.md']).toBeUndefined();
      expect(await kit.turnsOf(agent)).toHaveLength(1);
      expect((await undoLastTurn({ agent, root })).status).toBe('restored');
      expect(disk.filesOf({ folder: root })['notes.txt']).toBeUndefined();
      expect(disk.filesOf({ folder: place })['notes.txt']).toBe('private');
    },
    WALK_MS,
  );

  it(
    'a push that fails leaves no link, and Retry goes up to the same address',
    async () => {
      const { projectId, root } = await kit.newProject({ name: 'notify-relay' });
      disk.write({ folder: root, files: { 'README.md': '# notify-relay' } });
      const bare = disk.openBare({ name: 'notify-relay' });
      const hook = join(bare.path, 'hooks', 'pre-receive');
      writeFileSync(hook, '#!/bin/sh\necho closed for today >&2\nexit 1\n');
      chmodSync(hook, 0o755);

      const failed = await kit.publishTo({ projectId, url: bare.url });

      expect(failed).toMatchObject({ kind: 'failed', step: 'push' });
      expect(disk.git({ cwd: root, args: ['remote'] })).toBe('');
      expect(kit.projectOf({ projectId }).kind).toBe('folder');

      rmSync(hook);
      expect(
        await kit.publishTo({
          projectId,
          url: bare.url,
          ...(failed.kind === 'failed' && { commit: failed.commit ?? '' }),
        }),
      ).toEqual({ kind: 'published', remoteUrl: bare.url });
      expect(disk.git({ cwd: bare.path, args: ['rev-list', '--count', 'main'] })).toBe('1');
      expect(disk.git({ cwd: root, args: ['rev-parse', 'origin/main'] })).toBe(
        disk.git({ cwd: root, args: ['rev-parse', 'main'] }),
      );
      expect(kit.projectOf({ projectId }).kind).toBe('repo');
    },
    WALK_MS,
  );

  it(
    'a commit of an editor between the commit and the push never goes online, and the new list is shown',
    async () => {
      const { projectId, root } = await kit.newProject({ name: 'acme-web' });
      disk.write({ folder: root, files: { 'README.md': '# acme-web' } });
      const bare = disk.openBare({ name: 'acme-web' });
      kit.justBefore({
        command: 'project_publish_main',
        act: () => {
          disk.write({ folder: root, files: { 'salaries.md': 'private' } });
          disk.git({ cwd: root, args: ['add', 'salaries.md'] });
          disk.git({ cwd: root, args: ['commit', '--quiet', '-m', 'an editor commits'] });
        },
      });

      const stopped = await kit.publishTo({ projectId, url: bare.url });

      expect(stopped).toMatchObject({
        kind: 'changed',
        wasCommitted: true,
        remoteUrl: bare.url,
        plan: {
          entries: expect.arrayContaining([expect.objectContaining({ key: 'salaries.md' })]),
        },
      });
      expect(disk.git({ cwd: bare.path, args: ['for-each-ref'] })).toBe('');
      expect(disk.git({ cwd: root, args: ['remote'] })).toBe('');
      expect(kit.projectOf({ projectId }).kind).toBe('folder');

      expect(await kit.publishTo({ projectId, url: bare.url })).toMatchObject({
        kind: 'published',
      });
    },
    WALK_MS,
  );

  it(
    'a repository that has files is refused, and another address takes the work',
    async () => {
      const { projectId, root } = await kit.newProject({ name: 'payments-api' });
      disk.write({ folder: root, files: { 'README.md': '# payments-api' } });
      const full = disk.openBare({ name: 'payments-old' });
      const seed = join(disk.root, 'seed');
      disk.git({ cwd: disk.root, args: ['clone', '--quiet', full.url, seed] });
      disk.write({ folder: seed, files: { 'old.md': 'old' } });
      disk.git({ cwd: seed, args: ['add', '--all'] });
      disk.git({ cwd: seed, args: ['commit', '--quiet', '-m', 'old'] });
      disk.git({ cwd: seed, args: ['push', '--quiet', 'origin', 'HEAD:main'] });
      const before = disk.git({ cwd: full.path, args: ['rev-parse', 'main'] });
      const empty = disk.openBare({ name: 'payments-api' });

      expect(await kit.publishTo({ projectId, url: full.url })).toMatchObject({
        kind: 'failed',
        step: 'check',
        message: 'This repository already has files. Pick an empty one.',
      });
      expect(disk.git({ cwd: full.path, args: ['rev-parse', 'main'] })).toBe(before);
      expect(disk.git({ cwd: root, args: ['remote'] })).toBe('');

      expect(await kit.publishTo({ projectId, url: empty.url })).toMatchObject({
        kind: 'published',
      });
      expect(kit.projectOf({ projectId }).remoteUrl).toBe('git.acme.test/payments-api');
    },
    WALK_MS,
  );

  it(
    'a message that waits is saved with its reason, and Cancel leaves the line',
    async () => {
      const { workspaceId, root } = await kit.newProject({ name: 'cascadia' });
      const boats = await kit.startAgent({ workspaceId, goal: 'List our boats' });
      const prices = await kit.startAgent({ workspaceId, goal: 'Add the prices' });
      let letGo: () => void = () => undefined;
      const held = new Promise<void>((resolve) => {
        letGo = resolve;
      });
      const first = kit.send({
        agent: boats,
        text: 'Write the page',
        work: async () => held,
      });
      await vi.waitFor(() => expect(kit.live.size).toBe(1));
      const waiting = useAppStore.getState().sendAgentMessage({
        sessionId: prices.sessionId,
        turn: {
          id: 'row-prices',
          agentId: prices.agentId,
          content: 'Add prices',
          attachments: [],
          override: undefined,
        },
      });
      await vi.waitFor(async () =>
        expect(
          (await listAgentQueuedMessages(storySqlite(), [prices.agentId])).map(
            ({ holdReason }) => holdReason,
          ),
        ).toEqual(['The app closed while this waited for cascadia.']),
      );

      useAppStore.getState().cancelWriterWait({ agentId: prices.agentId });
      await waiting;
      letGo();
      await first;

      expect(
        await rust.ask({
          command: 'worktree_write_set_acquire',
          args: { paths: [root], holder: 'after-the-walk', isInLine: false },
        }),
      ).toMatchObject({ isGranted: true });
    },
    WALK_MS,
  );

  it(
    'a turn the app died in is closed at the next start with what it changed',
    async () => {
      const { workspaceId, projectId, root } = await kit.newProject({ name: 'acme-desk' });
      const agent = await kit.startAgent({ workspaceId, goal: 'Write the memo' });
      const runId = crypto.randomUUID();
      await fileVersionsFolderBegin({
        folderPath: root,
        folderId: projectId,
        sessionId: agent.sessionId,
        runId,
      });
      disk.write({ folder: root, files: { 'half.md': 'half a memo' } });

      await startFolderVersions({
        set: useAppStore.setState,
        get: useAppStore.getState,
        nowMs: Date.now() + 120_000,
      });

      expect((await kit.turnsOf(agent)).map((turn) => turn.runId)).toEqual([runId]);
      expect((await undoLastTurn({ agent, root })).status).toBe('restored');
      expect(disk.filesOf({ folder: root })).toEqual({});
    },
    WALK_MS,
  );

  it(
    'an old first lap works in its folder after the start, and goes online from there',
    async () => {
      const { projectId, root } = await kit.newProject({ name: 'acme-portal' });
      disk.write({ folder: root, files: { '.gitignore': '/.goodboy/\n' } });
      disk.git({ cwd: root, args: ['init', '--quiet', '-b', 'main'] });
      disk.git({ cwd: root, args: ['add', '--all'] });
      disk.git({ cwd: root, args: ['commit', '--quiet', '-m', 'first'] });
      disk.write({ folder: root, files: { 'README.md': '# acme-portal' } });
      const db = storySqlite();
      await db.execute("UPDATE projects SET kind = 'repo' WHERE id = ?", [projectId]);
      await setSetting(
        db,
        bootstrapPhaseKey(projectId),
        serializeBootstrapPhase(freshBootstrapPhase(TEST_NOW)),
      );

      await convertFirstLaps({ get: useAppStore.getState });

      expect(await rowsOf({ sql: 'SELECT kind FROM projects' })).toEqual([{ kind: 'folder' }]);
      expect(
        await rowsOf({ sql: "SELECT key FROM settings WHERE key LIKE 'bootstrap.%'" }),
      ).toEqual([]);
      const bare = disk.openBare({ name: 'acme-portal' });
      expect(await kit.publishTo({ projectId, url: bare.url })).toMatchObject({
        kind: 'published',
      });
      expect(disk.git({ cwd: bare.path, args: ['rev-list', '--count', 'main'] })).toBe('2');
    },
    WALK_MS,
  );

  it(
    'every cleanup leaves every file, and only the saved versions go',
    async () => {
      const { workspaceId, projectId, root } = await kit.newProject({ name: 'acme-notes' });
      const agent = await kit.startAgent({ workspaceId, goal: 'Write the memo' });
      await kit.send({
        agent,
        text: 'Write the memo',
        work: ({ workingDir }) =>
          disk.write({
            folder: workingDir,
            files: { 'memo.md': 'the memo', 'sessions/plan/notes.md': 'the plan', '.env': 'A=1' },
          }),
      });
      await useAppStore.getState().trackFolderWithGit({ projectId, include: [] });
      const files = disk.filesOf({ folder: root });
      const head = disk.git({ cwd: root, args: ['rev-parse', 'HEAD'] });
      expect(Object.keys(files)).toEqual([
        '.env',
        '.gitignore',
        'memo.md',
        'sessions/plan/notes.md',
      ]);

      await cleanUpEverywhere({
        useAppStore,
        workspaceId,
        projectId,
        sessionIds: [agent.sessionId],
        onCleaned: ({ step }) => expect(disk.filesOf({ folder: root }), step).toEqual(files),
      });

      expect(disk.git({ cwd: root, args: ['rev-parse', 'HEAD'] })).toBe(head);
      expect(disk.git({ cwd: root, args: ['status', '--porcelain'] })).toBe('');
    },
    WALK_MS,
  );
});
