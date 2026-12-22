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
import { aProject, aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';
import { riskOf } from '../riskOf';

const WORKSPACE = brandId<WorkspaceId>({ value: 'ws-northwind' });
const AT = brandId<IsoDateTime>({ value: '2026-12-15T10:00:00.000Z' });
const session = aSession({ goal: 'Fix the retry drift', workspaceId: WORKSPACE });
const ledger = aProject({ workspaceId: WORKSPACE, name: 'ledger-core' });
const payments = aProject({ workspaceId: WORKSPACE, name: 'payments-api' });

const mountOf = ({
  name,
  projectId,
}: {
  readonly name: string;
  readonly projectId: SessionProjectMount['projectId'];
}): SessionProjectMount => ({
  mountId: brandId<MountId>({ value: `mount-${name}` }),
  sessionId: session.id,
  projectId,
  mountName: name,
  worktreePath: `/work/${name}`,
  lastWorktreePath: null,
  repoRoot: `/work/${name}`,
  branch: 'fix/retry',
  baseBranch: 'main',
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
});

const saved = {
  id: brandId<ProjectScriptId>({ value: 'script-test' }),
  projectId: ledger.id,
  name: 'test',
  body: 'pnpm test',
  sortOrder: 0,
  createdAt: AT,
  updatedAt: AT,
} satisfies ProjectScript;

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
    projects: [ledger, payments],
    projectScripts: { [WORKSPACE]: [saved] },
    sessionMounts: {},
    sessionProjectMounts: {
      [session.id]: [
        mountOf({ name: 'ledger-core', projectId: ledger.id }),
        mountOf({ name: 'payments-api', projectId: payments.id }),
      ],
    },
  });
  vi.clearAllMocks();
});

const runStep = async ({ step }: { readonly step: PlanInputStep }) => {
  const kit = voiceTestKit({ store, extra: commandMap });
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return store.getState().voicePlan;
};

const prefillsOf = (): ReadonlyArray<string> =>
  Object.values(store.getState().terminalTabs)
    .flat()
    .flatMap((tab) => (tab.prefill === undefined ? [] : [tab.prefill]));

const runStepOf = ({ command, project }: { readonly command: string; readonly project?: string }) =>
  runStep({
    step: {
      commandId: 'terminal.run',
      args: { session: session.id, command, ...(project === undefined ? {} : { project }) },
    },
  });

describe('terminal.run', () => {
  it('is always a confirm command', () => {
    const command = commandMap.find((candidate) => candidate.id === 'terminal.run');

    expect(command === undefined ? null : riskOf({ command })).toBe('confirm');
  });

  it('shows the exact command and the folder, and runs nothing before yes', async () => {
    const plan = await runStepOf({
      command: 'pnpm test --filter retry',
      project: payments.id,
    });
    const step = plan?.steps[0];

    expect(step?.pending?.kind).toBe('confirm');
    expect(step?.describe).toBe(
      "Run `pnpm test --filter retry` in payments-api (/work/payments-api). It can't be undone.",
    );
    expect(prefillsOf()).toEqual([]);
  });

  it('opens a new tab in the named project and types the command after yes', async () => {
    await runStepOf({ command: 'cargo test', project: payments.id });

    await store
      .getState()
      .confirmStep({ planId: store.getState().voicePlan?.id ?? '', stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
    expect(prefillsOf()).toEqual(['cargo test\r']);
    const tabs = Object.values(store.getState().terminalTabs).flat();
    expect(tabs).toHaveLength(1);
  });

  it('runs nothing when the plan is cancelled', async () => {
    await runStepOf({ command: 'cargo test', project: payments.id });

    await store.getState().cancelPlan({ planId: store.getState().voicePlan?.id ?? '' });

    expect(prefillsOf()).toEqual([]);
  });

  it('takes the project in front when the phrase names none', async () => {
    store.setState({
      sessionActiveMount: { [session.id]: brandId<MountId>({ value: 'mount-ledger-core' }) },
    });

    const plan = await runStepOf({ command: 'cargo test' });

    expect(plan?.steps[0]?.describe).toBe(
      "Run `cargo test` in ledger-core (/work/ledger-core). It can't be undone.",
    );
  });

  it('asks which project when two are mounted and none is in front', async () => {
    const plan = await runStepOf({ command: 'cargo test' });

    expect(plan?.steps[0]?.reason).toBe('Say which project to run it in.');
    expect(prefillsOf()).toEqual([]);
  });

  it('prefers the saved script whose name matches and shows its command', async () => {
    const plan = await runStepOf({ command: 'Test', project: ledger.id });

    expect(plan?.steps[0]?.describe).toBe(
      "Run `pnpm test` in ledger-core (/work/ledger-core). It can't be undone.",
    );
    const startTerminalRun = vi.fn();
    store.setState({ startTerminalRun });

    await store.getState().confirmStep({ planId: plan?.id ?? '', stepIndex: 0 });

    expect(startTerminalRun).toHaveBeenCalledOnce();
    expect(prefillsOf()).toEqual(['pnpm test\r']);
  });

  it('refuses an empty command and a command with a line break', async () => {
    const empty = await runStepOf({ command: '   ' });
    expect(empty?.steps[0]?.reason).toBe('Say the command to run.');

    const broken = await runStepOf({ command: 'echo a\nrm -rf x' });
    expect(broken?.steps[0]?.reason).toBe('A command must be one line.');
    expect(prefillsOf()).toEqual([]);
  });

  it('refuses a session with no folder and keeps the terminals as they were', async () => {
    store.setState({ sessionProjectMounts: { [session.id]: [] } });

    const plan = await runStepOf({ command: 'cargo test' });

    expect(plan?.steps[0]?.reason).toBe('This session has no folder to run it in.');
    expect(prefillsOf()).toEqual([]);
  });

  it('asks again on retry after a failure and never runs without the new yes', async () => {
    const plan = await runStepOf({ command: 'cargo test', project: payments.id });
    const planId = plan?.id ?? '';
    store.setState({ sessionProjectMounts: { [session.id]: [] } });
    await store.getState().confirmStep({ planId, stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');
    expect(prefillsOf()).toEqual([]);

    store.setState({
      sessionProjectMounts: {
        [session.id]: [mountOf({ name: 'payments-api', projectId: payments.id })],
      },
    });
    await store.getState().retryStep({ planId, stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.pending?.kind).toBe('confirm');
    expect(prefillsOf()).toEqual([]);

    await store.getState().confirmStep({ planId, stepIndex: 0 });

    expect(prefillsOf()).toEqual(['cargo test\r']);
  });

  it('says in the outcome that it cannot be undone', async () => {
    await runStepOf({ command: 'cargo test', project: payments.id });
    await store
      .getState()
      .confirmStep({ planId: store.getState().voicePlan?.id ?? '', stepIndex: 0 });

    const outcome = store.getState().voicePlan?.steps[0]?.outcome;

    expect(outcome?.isOk === true ? outcome.inverse : 'missing').toBeUndefined();
  });

  it('refuses the yes when the project in front changed after the card', async () => {
    const frontOf = ({ name }: { readonly name: string }) => ({
      sessionActiveMount: { [session.id]: brandId<MountId>({ value: `mount-${name}` }) },
    });
    store.setState(frontOf({ name: 'ledger-core' }));
    const plan = await runStepOf({ command: 'cargo test' });
    store.setState(frontOf({ name: 'payments-api' }));

    await store.getState().confirmStep({ planId: plan?.id ?? '', stepIndex: 0 });

    expect(prefillsOf()).toEqual([]);
    expect(store.getState().voicePlan?.steps[0]?.reason).toBe(
      'That changed since you saw it. Say it again.',
    );
  });

  it('refuses the yes when another mount took the folder shown on the card', async () => {
    const plan = await runStepOf({ command: 'cargo test', project: payments.id });
    store.setState({
      sessionProjectMounts: {
        [session.id]: [
          {
            ...mountOf({ name: 'payments-api', projectId: payments.id }),
            mountId: brandId<MountId>({ value: 'mount-payments-api-new' }),
          },
        ],
      },
    });

    await store.getState().confirmStep({ planId: plan?.id ?? '', stepIndex: 0 });

    expect(prefillsOf()).toEqual([]);
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');
  });

  it('refuses the yes when the saved script was edited, and shows the new one on retry', async () => {
    const plan = await runStepOf({ command: 'test', project: ledger.id });
    const planId = plan?.id ?? '';
    store.setState({
      projectScripts: { [WORKSPACE]: [{ ...saved, body: 'git clean -fdx' }] },
    });

    await store.getState().confirmStep({ planId, stepIndex: 0 });

    expect(prefillsOf()).toEqual([]);

    await store.getState().retryStep({ planId, stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.pending).toMatchObject({
      text: "Run `git clean -fdx` in ledger-core (/work/ledger-core). It can't be undone.",
    });
    expect(prefillsOf()).toEqual([]);
  });
});
