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
import { brandId, type MountId, type SessionProjectMount } from '@goodboy/types';
import { aProject, aSession, nextProjectId } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import { screenValueOf } from '../resolve/screenValueOf';
import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';

const session = aSession({ goal: 'Retry webhooks' });
const PROJECT_ID = nextProjectId();
const ROOT = '/w/payments-api-webhooks';
const FILE = `${ROOT}/src/retry.ts`;

const MOUNT: SessionProjectMount = {
  mountId: brandId<MountId>({ value: 'mount-payments-api' }),
  sessionId: session.id,
  projectId: PROJECT_ID,
  mountName: 'payments-api',
  worktreePath: ROOT,
  lastWorktreePath: null,
  repoRoot: '/repos/payments-api',
  branch: 'fix/webhooks',
  baseBranch: 'main',
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
};

type OpenCall = {
  readonly relPath: string;
  readonly isReveal: boolean;
};

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;
let opened: OpenCall[];
let terminals: string[];
let shouldFailOpen: boolean;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

type PathCall = {
  readonly path: string;
};

type GuardParams = {
  readonly value: unknown;
};

const openCallOf = ({ value }: GuardParams): OpenCall | null => {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const relPath: unknown = Reflect.get(value, 'relPath');
  const reveal: unknown = Reflect.get(value, 'reveal');
  return typeof relPath === 'string' && typeof reveal === 'boolean'
    ? { relPath, isReveal: reveal }
    : null;
};

const pathCallOf = ({ value }: GuardParams): PathCall | null => {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const path: unknown = Reflect.get(value, 'path');
  return typeof path === 'string' ? { path } : null;
};

beforeEach(async () => {
  await resetStoryStore();
  opened = [];
  terminals = [];
  shouldFailOpen = false;
  stubStoryInvoke({
    explore_open: (args: unknown) => {
      if (shouldFailOpen) {
        throw new Error('The file is gone');
      }
      const call = openCallOf({ value: args });
      if (call !== null) {
        opened.push(call);
      }
      return null;
    },
    open_in_external_terminal: (args: unknown) => {
      const call = pathCallOf({ value: args });
      if (call !== null) {
        terminals.push(call.path);
      }
      return null;
    },
    detect_terminals: [],
  });
  store.setState({
    sessions: [session],
    currentSessionId: session.id,
    currentWorkspaceId: session.workspaceId,
    projects: [aProject({ id: PROJECT_ID, name: 'payments-api' })],
    sessionProjectMounts: { [session.id]: [MOUNT] },
    drawer: {
      kind: 'explore-file',
      sessionId: session.id,
      payload: {
        sessionDir: ROOT,
        entry: {
          name: 'retry.ts',
          relPath: 'src/retry.ts',
          isDir: false,
          sizeBytes: 120,
          modifiedAt: null,
        },
      },
    },
  });
});

type RunParams = {
  readonly step: PlanInputStep;
};

const runStep = async ({ step }: RunParams) => {
  const kit = voiceTestKit({ store, extra: commandMap, names: {} });
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return store.getState().voicePlan?.steps[0];
};

describe('the file commands', () => {
  it('reads the file shown in the drawer as the screen default', () => {
    expect(
      screenValueOf({ kind: 'file', state: store.getState(), screen: { sessionId: session.id } }),
    ).toBe(FILE);
  });

  it('opens the file shown in the drawer, read when the plan starts', async () => {
    const step = await runStep({
      step: { commandId: 'exploreFile.openInEditor', args: { file: FILE } },
    });

    expect(step?.describe).toBe('Open retry.ts');
    expect(step?.status).toBe('done');
    expect(opened).toEqual([{ relPath: 'src/retry.ts', isReveal: false }]);
  });

  it('shows the file in its folder', async () => {
    await runStep({ step: { commandId: 'exploreFile.reveal', args: { file: FILE } } });

    expect(opened).toEqual([{ relPath: 'src/retry.ts', isReveal: true }]);
  });

  it('reports a failed open and keeps the step retryable', async () => {
    shouldFailOpen = true;

    const step = await runStep({
      step: { commandId: 'exploreFile.openInEditor', args: { file: FILE } },
    });

    expect(step?.status).toBe('failed');
    expect(opened).toEqual([]);

    shouldFailOpen = false;
    await store.getState().retryStep({
      planId: store.getState().voicePlan?.id ?? '',
      stepIndex: 0,
    });

    expect(opened).toEqual([{ relPath: 'src/retry.ts', isReveal: false }]);
  });

  it('opens a session folder in the terminal app by name', async () => {
    const step = await runStep({
      step: {
        commandId: 'exploreFile.openInTerminalApp',
        args: { file: ROOT },
      },
    });

    expect(step?.describe).toBe('Open in the terminal app payments-api-webhooks');
    expect(terminals).toEqual([ROOT]);
  });

  it('refuses the terminal app for a file, not a folder', async () => {
    const step = await runStep({
      step: { commandId: 'exploreFile.openInTerminalApp', args: { file: FILE } },
    });

    expect(step?.status).toBe('failed');
    expect(terminals).toEqual([]);
  });
});
