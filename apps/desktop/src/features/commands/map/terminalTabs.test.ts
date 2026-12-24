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
import { aSession } from '@goodboy/types/testing';
import type { TerminalOwner, TerminalTab, TerminalTabId } from '../../../shared/types/terminal';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import { terminalOwnerKey } from '../../../store/slices/terminal/terminalOwner';
import { dockGridOwner } from '../../../store/slices/drawer/dockGridWrites';
import { EMPTY_DRAWER_GRID } from '../../../store/slices/drawer/state';
import { terminalPanelsOf } from '../../../store/slices/drawer/terminalPanels/terminalPanelsOf';
import type { PlanInputStep } from '../plan';
import { resolveSpokenArgs } from '../resolve/resolveSpokenArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';

const WORKSPACE = brandId<WorkspaceId>({ value: 'ws-northwind' });
const session = aSession({ goal: 'Retry webhooks', workspaceId: WORKSPACE });
const owner: TerminalOwner = { kind: 'session', sessionId: session.id };

type TabParams = {
  readonly id: string;
  readonly title: string;
  readonly status: TerminalTab['status'];
};

const tabOf = ({ id, title, status }: TabParams): TerminalTab => ({
  id: brandId<TerminalTabId>({ value: id }),
  owner,
  title,
  cwd: '/work/payments-api',
  status,
  createdAt: 1,
});

const TESTS = tabOf({ id: 'tab-tests', title: 'npm test', status: 'running' });
const SERVER = tabOf({ id: 'tab-server', title: 'server', status: 'exited' });

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;
let closed: string[];
let renamed: string[];

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  closed = [];
  renamed = [];
  store.setState({
    currentWorkspaceId: WORKSPACE,
    sessions: [session],
    currentSessionId: session.id,
    terminalTabs: { [terminalOwnerKey({ owner })]: [TESTS, SERVER] },
    terminalSelection: { sessionId: session.id, worktree: null, terminalId: TESTS.id },
    closeTerminalTab: ({ tabId }) => {
      closed.push(tabId);
    },
    renameTerminalTab: async ({ tabId, title }) => {
      renamed.push(`${tabId}:${title}`);
      store.setState({ terminalNames: { ...store.getState().terminalNames, [tabId]: title } });
    },
  });
});

type RunParams = {
  readonly step: PlanInputStep;
  readonly isSpoken?: boolean;
};

const runStep = async ({ step, isSpoken = false }: RunParams) => {
  const kit = voiceTestKit({ store, extra: commandMap });
  const ports = isSpoken ? { ...kit.ports, resolveArgs: resolveSpokenArgs } : kit.ports;
  await store.getState().startPlan({ utterance: 'test', ports, steps: [step] });
  return { step: store.getState().voicePlan?.steps[0], ports };
};

const planId = (): string => store.getState().voicePlan?.id ?? '';

const stepNow = () => store.getState().voicePlan?.steps[0];

describe('terminal.closeTab', () => {
  it('reads the focused tab once at plan start, asks first, closes nothing before yes, then closes that tab', async () => {
    const { step } = await runStep({
      step: { commandId: 'terminal.closeTab', args: {} },
      isSpoken: true,
    });

    expect(step?.pending?.kind).toBe('confirm');
    expect(step?.describe).toBe('Close the terminal tab npm test');
    expect(closed).toEqual([]);

    store.setState({
      terminalSelection: { sessionId: session.id, worktree: null, terminalId: SERVER.id },
    });
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(closed).toEqual([TESTS.id]);
  });

  it('closes nothing when the plan is cancelled', async () => {
    await runStep({ step: { commandId: 'terminal.closeTab', args: { tab: TESTS.id } } });

    await store.getState().cancelPlan({ planId: planId() });

    expect(closed).toEqual([]);
  });

  it('closes an exited tab at once, without a card', async () => {
    await runStep({ step: { commandId: 'terminal.closeTab', args: { tab: SERVER.id } } });

    expect(stepNow()?.status).toBe('done');
    expect(closed).toEqual([SERVER.id]);
  });

  it('fails in plain words when the tab is already gone', async () => {
    await runStep({ step: { commandId: 'terminal.closeTab', args: { tab: 'tab-gone' } } });

    expect(stepNow()?.status).toBe('failed');
    expect(closed).toEqual([]);
  });
});

describe('terminal.renameTab', () => {
  it('renames the named tab and undoes it back to the old name', async () => {
    const { ports } = await runStep({
      step: { commandId: 'terminal.renameTab', args: { tab: SERVER.id, title: 'api server' } },
    });

    expect(renamed).toEqual([`${SERVER.id}:api server`]);

    await store.getState().undoHistoryEntry({
      entryId: voiceTurnListOf({ state: store.getState() })[0]?.id ?? '',
      ports,
    });

    expect(renamed).toEqual([`${SERVER.id}:api server`, `${SERVER.id}:server`]);
  });

  it('fails in plain words when the rename does not land', async () => {
    store.setState({
      renameTerminalTab: async () => {
        throw new Error('The terminal kept its name.');
      },
    });

    await runStep({
      step: { commandId: 'terminal.renameTab', args: { tab: SERVER.id, title: 'api server' } },
    });

    expect(stepNow()?.status).toBe('failed');
    expect(store.getState().terminalNames[SERVER.id]).toBeUndefined();
  });
});

describe('terminal.showTab', () => {
  it('shows the named tab', async () => {
    await runStep({ step: { commandId: 'terminal.showTab', args: { tab: SERVER.id } } });

    expect(stepNow()?.status).toBe('done');
    expect(store.getState().activeTerminalTab[terminalOwnerKey({ owner })]).toBe(SERVER.id);
  });
});

describe.each([
  { id: 'terminalTab.splitRight', side: 'right' },
  { id: 'terminalTab.splitDown', side: 'down' },
] as const)('$id', ({ id, side }) => {
  const known = [TESTS.id, SERVER.id];

  const panelsNow = () =>
    terminalPanelsOf({ grid: store.getState().drawerGrid ?? EMPTY_DRAWER_GRID, known });

  beforeEach(() => {
    dockGridOwner.take({ workspaceId: WORKSPACE });
    store.getState().openDrawer({
      kind: 'terminal',
      sessionId: session.id,
      payload: { terminalId: TESTS.id },
    });
  });

  it('splits the focused shell into a new panel on its side', async () => {
    expect(panelsNow()).toHaveLength(1);

    await runStep({ step: { commandId: id, args: {} }, isSpoken: true });

    expect(stepNow()?.status).toBe('done');
    const panels = panelsNow();
    expect(panels).toHaveLength(2);
    expect(panels[1]?.side).toBe(side);
    expect(panels[1]?.shells).toEqual([TESTS.id]);
  });

  it('splits the shell the panel shows when none was picked', async () => {
    store.setState({ terminalSelection: null });

    await runStep({ step: { commandId: id, args: {} }, isSpoken: true });

    expect(stepNow()?.status).toBe('done');
    expect(panelsNow()[1]?.shells).toEqual([TESTS.id]);
  });

  it('splits nothing when no terminal tab is open', async () => {
    store.setState({ terminalSelection: null, terminalTabs: {} });

    await runStep({ step: { commandId: id, args: {} }, isSpoken: true });

    expect(stepNow()?.status).not.toBe('done');
  });

  it('says the shell is alone and splits nothing when its panel holds one shell', async () => {
    store.setState({ terminalTabs: { [terminalOwnerKey({ owner })]: [TESTS] } });

    await runStep({ step: { commandId: id, args: { tab: TESTS.id } } });

    expect(stepNow()?.status).toBe('failed');
    expect(JSON.stringify(stepNow())).toContain('alone in its panel');
  });
});
