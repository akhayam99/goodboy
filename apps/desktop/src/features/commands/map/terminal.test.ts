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
import {
  brandId,
  type IsoDateTime,
  type MountId,
  type ProjectScript,
  type ProjectScriptId,
  type SessionProjectMount,
  type WorkspaceId,
} from '@goodboy/types';
import type { TerminalTabId } from '../../../shared/types/terminal';
import { aProject, aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import { selectGridTool } from '../../../store/slices/drawer/selectGridTool';
import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';

const terminal = vi.hoisted(() => ({
  openSessionTerminalHere: vi.fn(async () => undefined),
  openWorkspaceTerminal: vi.fn(async () => undefined),
}));

vi.mock('../../terminal/openSessionTerminalHere', () => terminal);
vi.mock('../../terminal/openWorkspaceTerminal', () => terminal);

const WORKSPACE = brandId<WorkspaceId>({ value: 'ws-northwind' });
const session = aSession({ goal: 'Fix the rounding drift', workspaceId: WORKSPACE });

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    currentWorkspaceId: WORKSPACE,
    sessions: [session],
    currentSessionId: session.id,
  });
  vi.clearAllMocks();
});

const runStep = async ({ step }: { readonly step: PlanInputStep }) => {
  const kit = voiceTestKit({ store, extra: commandMap });
  await store.getState().startPlan({
    utterance: 'test',
    ports: kit.ports,
    steps: [step],
  });
  return store.getState().voicePlan?.steps[0];
};

describe('terminal.open and terminal.newTab', () => {
  it('term-08 opens the workspace terminal when no session is on screen', async () => {
    store.setState({ currentSessionId: null });

    const step = await runStep({ step: { commandId: 'terminal.open', args: {} } });

    expect(step?.status).toBe('done');
    expect(step?.describe).toBe('Open a workspace terminal');
    expect(terminal.openWorkspaceTerminal).toHaveBeenCalledExactlyOnceWith({
      workspaceId: WORKSPACE,
      isFresh: false,
    });
    expect(terminal.openSessionTerminalHere).not.toHaveBeenCalled();
  });

  it('open a terminal for the named session, fresh only for a new tab', async () => {
    await runStep({ step: { commandId: 'terminal.open', args: { session: session.id } } });
    await runStep({ step: { commandId: 'terminal.newTab', args: { session: session.id } } });

    expect(terminal.openSessionTerminalHere).toHaveBeenNthCalledWith(1, {
      sessionId: session.id,
      isFresh: false,
    });
    expect(terminal.openSessionTerminalHere).toHaveBeenNthCalledWith(2, {
      sessionId: session.id,
      isFresh: true,
    });
  });

  it('fails when the terminal cannot open and works on retry', async () => {
    terminal.openSessionTerminalHere.mockRejectedValueOnce(new Error('no shell'));
    const failed = await runStep({
      step: { commandId: 'terminal.open', args: { session: session.id } },
    });

    expect(failed?.status).toBe('failed');

    await store
      .getState()
      .retryStep({ planId: store.getState().voicePlan?.id ?? '', stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
    expect(terminal.openSessionTerminalHere).toHaveBeenCalledTimes(2);
  });
});

describe('dock.close of the terminal', () => {
  it("says the terminal isn't open, then closes it when it is", async () => {
    const notOpen = await runStep({
      step: { commandId: 'dock.close', args: { tool: 'terminal' } },
    });

    expect(notOpen?.reason).toBe("The terminal panel isn't open.");

    store.getState().openDrawer({
      kind: 'terminal',
      sessionId: null,
      payload: { terminalId: brandId<TerminalTabId>({ value: 'ws:ws-harborline::t1' }) },
    });
    const closed = await runStep({ step: { commandId: 'dock.close', args: { tool: 'terminal' } } });

    expect(closed?.status).toBe('done');
    expect(selectGridTool({ state: store.getState(), kind: 'terminal' })).toBeNull();
  });
});

describe('script.run and script.stop', () => {
  const project = aProject({ workspaceId: WORKSPACE, name: 'ledger-core' });
  const AT = brandId<IsoDateTime>({ value: '2026-12-15T10:00:00.000Z' });
  const script = {
    id: brandId<ProjectScriptId>({ value: 'script-test' }),
    projectId: project.id,
    name: 'test',
    body: 'pnpm test',
    sortOrder: 0,
    createdAt: AT,
    updatedAt: AT,
  } satisfies ProjectScript;
  const mount = {
    mountId: brandId<MountId>({ value: 'mount-ledger' }),
    sessionId: session.id,
    projectId: project.id,
    mountName: 'ledger-core',
    worktreePath: '/work/ledger-core',
    lastWorktreePath: null,
    repoRoot: '/work/ledger-core',
    branch: 'fix/rounding',
    baseBranch: 'main',
    parallelIndex: 0,
    isAttached: true,
    diskState: 'present',
    revision: 1,
  } satisfies SessionProjectMount;

  beforeEach(() => {
    store.setState({
      projects: [project],
      projectScripts: { [WORKSPACE]: [script] },
      sessionMounts: {},
      sessionProjectMounts: { [session.id]: [mount] },
    });
  });

  it('term-01 runs the named script in the folder of that session and shows the command line', async () => {
    const startTerminalRun = vi.fn();
    store.setState({ startTerminalRun });

    const step = await runStep({
      step: { commandId: 'script.run', args: { session: session.id, script: script.id } },
    });

    expect(step?.status).toBe('done');
    expect(step?.describe).toBe('Run `pnpm test` in ledger-core');
    expect(startTerminalRun).toHaveBeenCalledWith(
      expect.objectContaining({
        run: expect.objectContaining({
          scriptName: 'test',
          projectName: 'ledger-core',
          sessionId: session.id,
        }),
      }),
    );
  });

  it('refuses a session with no folder for that project', async () => {
    store.setState({ sessionProjectMounts: { [session.id]: [] } });

    const step = await runStep({
      step: { commandId: 'script.run', args: { session: session.id, script: script.id } },
    });

    expect(step?.reason).toBe('This session has no folder for ledger-core.');
  });

  it('stops the running script in its terminal and says when nothing runs', async () => {
    const idle = await runStep({
      step: { commandId: 'script.stop', args: { session: session.id, script: script.id } },
    });
    expect(idle?.reason).toBe("That script isn't running.");

    store.setState({
      terminalRuns: {
        'terminal-1': {
          scriptName: 'test',
          projectName: 'ledger-core',
          sessionId: session.id,
          startedAt: 0,
          phase: 'opened',
          url: null,
          exitCode: null,
          tail: [],
        },
      },
    });
    storySpies.tauriInvoke.mockImplementationOnce(async () => undefined);
    const step = await runStep({
      step: { commandId: 'script.stop', args: { session: session.id, script: script.id } },
    });

    expect(step?.status).toBe('done');
    expect(storySpies.tauriInvoke).toHaveBeenCalledWith(
      'terminal_write',
      expect.objectContaining({ sessionId: 'terminal-1' }),
    );
    expect(step?.outcome?.isOk === true ? step.outcome.inverse : null).toEqual({
      args: { session: session.id, script: script.id },
    });
  });
});
