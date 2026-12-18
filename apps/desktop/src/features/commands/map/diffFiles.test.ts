vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type MountId, type SessionProjectMount, type WorkspaceId } from '@goodboy/types';
import { aProject, aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';
import { diffFileMatchOf } from './diffFileMatchOf';

const WORKSPACE = brandId<WorkspaceId>({ value: 'ws-northwind' });
const session = aSession({ goal: 'Fix the retry drift', workspaceId: WORKSPACE });
const project = aProject({ workspaceId: WORKSPACE, name: 'payments-api' });
const WORKTREE = '/work/payments-api';

const PATHS = [
  'src/webhooks/webhook.ts',
  'src/webhooks/retryPolicy.ts',
  'src/billing/ledger.ts',
  'src/billing/ledger.test.ts',
  'docs/retry.md',
];

const mount = {
  mountId: brandId<MountId>({ value: 'mount-payments' }),
  sessionId: session.id,
  projectId: project.id,
  mountName: 'payments-api',
  worktreePath: WORKTREE,
  lastWorktreePath: null,
  repoRoot: WORKTREE,
  branch: 'fix/retry',
  baseBranch: 'main',
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
} satisfies SessionProjectMount;

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

const serveFiles = ({ paths }: { readonly paths: ReadonlyArray<string> }) => {
  storySpies.tauriInvoke.mockImplementation(async (command?: unknown) =>
    command === 'worktree_changed_files'
      ? { paths, entries: [], additions: 0, deletions: 0, numstat: '' }
      : undefined,
  );
};

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    currentWorkspaceId: WORKSPACE,
    sessions: [session],
    currentSessionId: session.id,
    projects: [project],
    sessionMounts: {},
    sessionProjectMounts: { [session.id]: [mount] },
    drawer: null,
  });
  vi.clearAllMocks();
  serveFiles({ paths: PATHS });
});

const runStep = async ({ step }: { readonly step: PlanInputStep }) => {
  const kit = voiceTestKit({ store, extra: commandMap });
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return store.getState().voicePlan?.steps[0];
};

const shownPath = (): string | null => {
  const open = store.getState().drawer;
  return open?.kind === 'file-diff' ? open.payload.path : null;
};

const openFile = ({ file }: { readonly file: string }) =>
  runStep({ step: { commandId: 'diff.openFile', args: { session: session.id, file } } });

const openAt = ({ path }: { readonly path: string }) =>
  store.getState().openDrawer({
    kind: 'file-diff',
    sessionId: session.id,
    payload: { source: { kind: 'worktree', worktreePath: WORKTREE }, path },
  });

describe('diffFileMatchOf', () => {
  it('prefers the exact name, then the end of the path, then the name without extension', () => {
    expect(diffFileMatchOf({ paths: PATHS, spoken: 'webhook.ts' })).toEqual([
      'src/webhooks/webhook.ts',
    ]);
    expect(diffFileMatchOf({ paths: PATHS, spoken: 'billing/ledger.ts' })).toEqual([
      'src/billing/ledger.ts',
    ]);
    expect(diffFileMatchOf({ paths: PATHS, spoken: 'retryPolicy' })).toEqual([
      'src/webhooks/retryPolicy.ts',
    ]);
  });

  it('reads a spoken dot and ignores case and spaces', () => {
    expect(diffFileMatchOf({ paths: PATHS, spoken: 'Webhook punto ts' })).toEqual([
      'src/webhooks/webhook.ts',
    ]);
    expect(diffFileMatchOf({ paths: PATHS, spoken: 'ledger dot test dot ts' })).toEqual([
      'src/billing/ledger.test.ts',
    ]);
  });

  it('returns every file of the same tier and nothing for an unknown name', () => {
    expect(diffFileMatchOf({ paths: PATHS, spoken: 'ledger' })).toEqual(['src/billing/ledger.ts']);
    expect(diffFileMatchOf({ paths: PATHS, spoken: 'led' })).toEqual([
      'src/billing/ledger.ts',
      'src/billing/ledger.test.ts',
    ]);
    expect(diffFileMatchOf({ paths: PATHS, spoken: 'nothing.rs' })).toEqual([]);
  });
});

describe('diff.openFile', () => {
  it('opens the diff of the one file the name matches, in the worktree of the named session', async () => {
    const step = await openFile({ file: 'webhook.ts' });

    expect(step?.status).toBe('done');
    expect(step?.describe).toBe('Open the diff of webhook.ts in Fix the retry drift');
    expect(shownPath()).toBe('src/webhooks/webhook.ts');
    expect(store.getState().drawer).toMatchObject({
      sessionId: session.id,
      payload: { source: { kind: 'worktree', worktreePath: WORKTREE } },
    });
  });

  it('asks with the candidates when several files match and opens nothing', async () => {
    const step = await openFile({ file: 'led' });

    expect(step?.status).toBe('failed');
    expect(step?.reason).toBe(
      '2 changed files match "led": src/billing/ledger.ts, src/billing/ledger.test.ts. Say more of the path.',
    );
    expect(shownPath()).toBeNull();
  });

  it('fails in plain words for an unknown file and keeps the open diff', async () => {
    openAt({ path: 'src/billing/ledger.ts' });

    const step = await openFile({ file: 'nothing.rs' });

    expect(step?.reason).toBe('No changed file matches "nothing.rs".');
    expect(shownPath()).toBe('src/billing/ledger.ts');
  });

  it('keeps the old state when the changed files cannot be read, and works on retry', async () => {
    openAt({ path: 'src/billing/ledger.ts' });
    storySpies.tauriInvoke.mockImplementation(async () => {
      throw new Error('git is busy');
    });

    const failed = await openFile({ file: 'webhook.ts' });

    expect(failed?.reason).toBe("Couldn't read the changed files.");
    expect(shownPath()).toBe('src/billing/ledger.ts');

    serveFiles({ paths: PATHS });
    await store
      .getState()
      .retryStep({ planId: store.getState().voicePlan?.id ?? '', stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
    expect(shownPath()).toBe('src/webhooks/webhook.ts');
  });

  it('refuses a session with no folder', async () => {
    store.setState({ sessionProjectMounts: { [session.id]: [] } });

    const step = await openFile({ file: 'webhook.ts' });

    expect(step?.reason).toBe('This session has no folder with changes.');
  });
});

describe('diff.nextFile and diff.prevFile', () => {
  it('step from the open file diff to the file after and before it', async () => {
    openAt({ path: 'src/webhooks/retryPolicy.ts' });

    const next = await runStep({
      step: { commandId: 'diff.nextFile', args: { session: session.id } },
    });
    expect(next?.status).toBe('done');
    expect(shownPath()).toBe('src/billing/ledger.ts');

    const prev = await runStep({
      step: { commandId: 'diff.prevFile', args: { session: session.id } },
    });
    expect(prev?.status).toBe('done');
    expect(shownPath()).toBe('src/webhooks/retryPolicy.ts');
  });

  it('say so at the first and the last file and stay where they are', async () => {
    openAt({ path: 'docs/retry.md' });
    const last = await runStep({
      step: { commandId: 'diff.nextFile', args: { session: session.id } },
    });
    expect(last?.reason).toBe('This is the last changed file.');
    expect(shownPath()).toBe('docs/retry.md');

    openAt({ path: 'src/webhooks/webhook.ts' });
    const first = await runStep({
      step: { commandId: 'diff.prevFile', args: { session: session.id } },
    });
    expect(first?.reason).toBe('This is the first changed file.');
    expect(shownPath()).toBe('src/webhooks/webhook.ts');
  });

  it('ask for an open file diff first when none is shown', async () => {
    const step = await runStep({
      step: { commandId: 'diff.nextFile', args: { session: session.id } },
    });

    expect(step?.reason).toBe('Open the diff of a file first.');
  });

  it('keep the open diff when the read fails and step on retry', async () => {
    openAt({ path: 'src/webhooks/webhook.ts' });
    storySpies.tauriInvoke.mockImplementation(async () => {
      throw new Error('git is busy');
    });

    const failed = await runStep({
      step: { commandId: 'diff.nextFile', args: { session: session.id } },
    });
    expect(failed?.status).toBe('failed');
    expect(shownPath()).toBe('src/webhooks/webhook.ts');

    serveFiles({ paths: PATHS });
    await store
      .getState()
      .retryStep({ planId: store.getState().voicePlan?.id ?? '', stepIndex: 0 });

    expect(shownPath()).toBe('src/webhooks/retryPolicy.ts');
  });
});
