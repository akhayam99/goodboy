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

import { handleTableOf } from '../../voice/tools/handleTableOf';
import { runLookTool } from '../../voice/tools/runLookTool';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MonitorProcess, MonitorSnapshot } from '@goodboy/core/monitoring';
import { brandId, type MountId, type SessionProjectMount, type WorkspaceId } from '@goodboy/types';
import { aProject, aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import { portTargetFromStore } from '../../monitoring/portTargetFromStore';
import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';

const WORKSPACE = brandId<WorkspaceId>({ value: 'ws-northwind' });
const session = aSession({ goal: 'Retry webhooks', workspaceId: WORKSPACE });
const project = aProject({ name: 'payments-api', rootPath: '/work/payments-api' });
const PID = 4242;

const mount = {
  mountId: brandId<MountId>({ value: 'mount-payments' }),
  sessionId: session.id,
  projectId: project.id,
  mountName: 'payments-api',
  worktreePath: '/work/payments-api',
  lastWorktreePath: null,
  repoRoot: '/work/payments-api',
  branch: 'fix/webhooks',
  baseBranch: 'main',
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
} satisfies SessionProjectMount;

type SnapshotParams = {
  readonly pid: number;
  readonly birthId: string;
};

const snapshotOf = ({ pid, birthId }: SnapshotParams): MonitorSnapshot => ({
  listeners: [{ port: 3000, address: '127.0.0.1', protocol: 'tcp', pid }],
  processes: [
    {
      pid,
      ppid: 1,
      pgid: pid,
      name: 'node',
      cwd: '/work/payments-api',
      startedAt: 1,
      birthId,
      cpuPercent: 0,
      rssBytes: 0,
      uid: 501,
      argsMasked: 'node server.js',
    } satisfies MonitorProcess,
  ],
  takenAt: 1,
  isPlatformSupported: true,
});

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;
let scheduled: number[];
let forced: number[];

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  scheduled = [];
  forced = [];
  store.setState({
    currentWorkspaceId: WORKSPACE,
    sessions: [session],
    projects: [project],
    sessionProjectMounts: { [session.id]: [mount] },
    monitorSnapshot: snapshotOf({ pid: PID, birthId: 'birth-1' }),
    scheduleStop: async ({ pid }) => {
      scheduled.push(pid);
    },
    stopProcess: async ({ pid, isForced }) => {
      if (isForced) {
        forced.push(pid);
      }
      return { outcome: 'stopped', reason: null };
    },
  });
});

type RunParams = {
  readonly step: PlanInputStep;
};

const runStep = async ({ step }: RunParams) => {
  const kit = voiceTestKit({ store, extra: commandMap });
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return { step: store.getState().voicePlan?.steps[0], ports: kit.ports };
};

const planId = (): string => store.getState().voicePlan?.id ?? '';

const stepNow = () => store.getState().voicePlan?.steps[0];

describe('the seeded port', () => {
  it('reads the process on port 3000 from the store', () => {
    expect(portTargetFromStore({ state: store.getState(), port: 3000 })?.facts.holder?.pid).toBe(
      PID,
    );
  });
});

describe('port.stop', () => {
  const stopStep: PlanInputStep = { commandId: 'port.stop', args: { port: 3000 } };

  it('asks first, stops nothing before yes, then stops the process on that port', async () => {
    const { step } = await runStep({ step: stopStep });

    expect(step?.pending?.kind).toBe('confirm');
    expect(step?.describe).toBe('Stop node on port 3000');
    expect(scheduled).toEqual([]);

    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(scheduled).toEqual([PID]);
  });

  it('stops nothing when the plan is cancelled', async () => {
    await runStep({ step: stopStep });

    await store.getState().cancelPlan({ planId: planId() });

    expect(scheduled).toEqual([]);
  });

  it('refuses the yes when another process took the port after the card', async () => {
    await runStep({ step: stopStep });
    store.setState({ monitorSnapshot: snapshotOf({ pid: 5151, birthId: 'birth-2' }) });

    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(scheduled).toEqual([]);
    expect(stepNow()?.status).toBe('failed');
  });
});

describe('look.ports', () => {
  it('reads what listens on each port, with the project and the session that own it', () => {
    const handles = handleTableOf();

    const look = runLookTool({
      tool: 'look.ports',
      args: {},
      state: store.getState(),
      handles,
      workspaceId: WORKSPACE,
      now: Date.now(),
    });

    expect(look.isOk && look.data).toMatchObject({
      count: 1,
      running: [{ ports: [3000], process: 'node', project: 'payments-api' }],
    });
  });

  it('reads ports that were never scanned as not read, never as none', () => {
    store.setState({ monitorSnapshot: null });

    const look = runLookTool({
      tool: 'look.ports',
      args: {},
      state: store.getState(),
      handles: handleTableOf(),
      workspaceId: WORKSPACE,
      now: Date.now(),
    });

    expect(look.isOk && look.data).toMatchObject({ isRead: false, count: null, running: [] });
  });
});

describe('port.forceStop', () => {
  const forceStep: PlanInputStep = { commandId: 'port.forceStop', args: { port: 3000 } };

  it('asks first, forces nothing before yes, then force stops the named process', async () => {
    const { step } = await runStep({ step: forceStep });

    expect(step?.pending?.kind).toBe('confirm');
    expect(forced).toEqual([]);

    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(forced).toEqual([PID]);
  });

  it('forces nothing when the plan is cancelled', async () => {
    await runStep({ step: forceStep });

    await store.getState().cancelPlan({ planId: planId() });

    expect(forced).toEqual([]);
  });

  it('refuses the yes when the process restarted after the card', async () => {
    await runStep({ step: forceStep });
    store.setState({ monitorSnapshot: snapshotOf({ pid: PID, birthId: 'birth-2' }) });

    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(forced).toEqual([]);
  });

  it('fails in plain words when the process refuses to stop', async () => {
    store.setState({
      stopProcess: async () => ({ outcome: 'refused', reason: 'That process is not yours.' }),
    });
    await runStep({ step: forceStep });

    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(stepNow()?.status).toBe('failed');
    expect(stepNow()?.reason).toBe('That process is not yours.');
  });
});

describe('port.stopAll', () => {
  const allStep = (): PlanInputStep => ({
    commandId: 'port.stopAll',
    args: { session: session.id },
  });

  it('asks first with the count, stops nothing before yes, then stops every process of the session', async () => {
    const { step } = await runStep({ step: allStep() });

    expect(step?.pending?.kind).toBe('confirm');
    expect(step?.describe).toBe('Stop all 1 process of Retry webhooks');
    expect(scheduled).toEqual([]);

    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(scheduled).toEqual([PID]);
  });

  it('stops nothing when the plan is cancelled', async () => {
    await runStep({ step: allStep() });

    await store.getState().cancelPlan({ planId: planId() });

    expect(scheduled).toEqual([]);
  });
});

describe('port pin, unpin, hide and description', () => {
  it('pins the port and undoes it by unpinning', async () => {
    const { ports } = await runStep({ step: { commandId: 'port.pin', args: { port: 3000 } } });

    expect(store.getState().monitorPinned.map((pin) => pin.port)).toEqual([3000]);

    await store.getState().undoHistoryEntry({
      entryId: voiceTurnListOf({ state: store.getState() })[0]?.id ?? '',
      ports,
    });

    expect(store.getState().monitorPinned).toEqual([]);
  });

  it('unpins the port and undoes it back to the same description', async () => {
    store.setState({ monitorPinned: [{ port: 3000, description: 'api server' }] });

    const { ports } = await runStep({ step: { commandId: 'port.unpin', args: { port: 3000 } } });

    expect(store.getState().monitorPinned).toEqual([]);

    await store.getState().undoHistoryEntry({
      entryId: voiceTurnListOf({ state: store.getState() })[0]?.id ?? '',
      ports,
    });

    expect(store.getState().monitorPinned).toEqual([{ port: 3000, description: 'api server' }]);
  });

  it('hides the port and undoes it by showing it again', async () => {
    const { ports } = await runStep({ step: { commandId: 'port.hide', args: { port: 3000 } } });

    expect(store.getState().monitorHidden.map((hidden) => hidden.port)).toEqual([3000]);

    await store.getState().undoHistoryEntry({
      entryId: voiceTurnListOf({ state: store.getState() })[0]?.id ?? '',
      ports,
    });

    expect(store.getState().monitorHidden).toEqual([]);
  });

  it('describes a pinned port and undoes it back to the old description', async () => {
    store.setState({ monitorPinned: [{ port: 3000, description: 'api server' }] });

    const { ports } = await runStep({
      step: { commandId: 'port.editDescription', args: { port: 3000, text: 'webhook relay' } },
    });

    expect(store.getState().monitorPinned[0]?.description).toBe('webhook relay');

    await store.getState().undoHistoryEntry({
      entryId: voiceTurnListOf({ state: store.getState() })[0]?.id ?? '',
      ports,
    });

    expect(store.getState().monitorPinned[0]?.description).toBe('api server');
  });

  it('refuses to describe a port that is not pinned', async () => {
    await runStep({
      step: { commandId: 'port.editDescription', args: { port: 3000, text: 'webhook relay' } },
    });

    expect(stepNow()?.status).toBe('failed');
  });
});

describe('port.showCommand', () => {
  it('answers with the command line of the process on the port', async () => {
    await runStep({ step: { commandId: 'port.showCommand', args: { port: 3000 } } });

    const outcome = stepNow()?.outcome;

    expect(outcome?.isOk === true ? outcome.answer?.facts : []).toEqual([
      { label: 'Command', value: 'node server.js' },
    ]);
  });
});
