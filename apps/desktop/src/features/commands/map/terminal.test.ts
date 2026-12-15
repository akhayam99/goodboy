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
import { brandId, type WorkspaceId } from '@goodboy/types';
import type { TerminalTabId } from '../../../shared/types/terminal';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import { selectGridTool } from '../../../store/slices/drawer/selectGridTool';
import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';

const terminal = vi.hoisted(() => ({
  openSessionTerminalHere: vi.fn(async () => undefined),
}));

vi.mock('../../terminal/openSessionTerminalHere', () => terminal);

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
    planId: `plan-${step.commandId}`,
    utterance: 'test',
    ports: kit.ports,
    steps: [step],
  });
  return store.getState().voicePlan?.steps[0];
};

describe('terminal.open and terminal.newTab', () => {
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

    await store.getState().retryStep({ planId: 'plan-terminal.open', stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
    expect(terminal.openSessionTerminalHere).toHaveBeenCalledTimes(2);
  });
});

describe('terminal.close', () => {
  it("says the terminal isn't open, then closes it when it is", async () => {
    const notOpen = await runStep({ step: { commandId: 'terminal.close', args: {} } });

    expect(notOpen?.reason).toBe("The terminal isn't open.");

    store.getState().openDrawer({
      kind: 'terminal',
      sessionId: null,
      payload: { terminalId: brandId<TerminalTabId>({ value: 'ws:ws-harborline::t1' }) },
    });
    const closed = await runStep({ step: { commandId: 'terminal.close', args: {} } });

    expect(closed?.status).toBe('done');
    expect(selectGridTool({ state: store.getState(), kind: 'terminal' })).toBeNull();
  });
});
