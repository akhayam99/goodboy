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
import { brandId, type IsoDateTime, type StarredIssue } from '@goodboy/types';
import { aProject, aSession, aWorkspace } from '@goodboy/types/testing';
import type { DiscardParams, StartLaunchParams } from '../../companion/actions/handlerTypes';
import type { InboxRecord } from '../../inbox/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import { sessionPlace } from '../../../store/slices/navigation/place';
import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';
import { recordLaunchOf } from './recordLaunchOf';
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';

const workspace = aWorkspace({ name: 'Harborline' });
const RECORD_KEY = 'jira:ACME-12';

const RECORD: InboxRecord = {
  key: RECORD_KEY,
  provider: 'jira',
  kind: 'issue',
  identifier: 'ACME-12',
  title: 'Retry webhooks on payments-api',
  state: 'open',
  stateLabel: 'To do',
  updatedAt: '2026-12-16T09:00:00.000Z',
  url: 'https://acme.example/browse/ACME-12',
  context: '',
  payload: {
    provider: 'jira',
    kind: 'issue',
    sessionId: null,
    issue: {
      id: '10012',
      key: 'ACME-12',
      summary: 'Retry webhooks on payments-api',
      description: '',
      status: 'To do',
      statusCategory: 'new',
      issueType: 'Task',
      priority: null,
      assignee: null,
      reporter: null,
      labels: [],
      created: '2026-12-16T09:00:00.000Z',
      updated: '2026-12-16T09:00:00.000Z',
      url: 'https://acme.example/browse/ACME-12',
    },
  },
};

const STARRED: StarredIssue = {
  workspaceId: workspace.id,
  provider: 'jira',
  externalId: '10012',
  identifier: 'ACME-12',
  container: null,
  title: 'Retry webhooks on payments-api',
  url: 'https://acme.example/browse/ACME-12',
  state: 'open',
  stateLabel: null,
  starredAt: brandId<IsoDateTime>({ value: '2026-12-16T09:00:00.000Z' }),
  refreshedAt: null,
};

type StarCall = {
  readonly isStar: boolean;
};

type CreateSession = ReturnType<StoryStore['getState']>['createSession'];

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;
let calls: StarCall[];
let shouldFail: boolean;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  calls = [];
  shouldFail = false;
  store.setState({
    workspaces: [workspace],
    currentWorkspaceId: workspace.id,
    inboxRecordIndex: { [workspace.id]: [RECORD] },
    starredIssues: { [workspace.id]: [] },
    starIssueRecord: async () => {
      if (shouldFail) {
        throw new Error('The star did not save');
      }
      calls.push({ isStar: true });
      store.setState({
        starredIssues: {
          [workspace.id]: [STARRED],
        },
      });
    },
    unstarIssue: async () => {
      calls.push({ isStar: false });
      store.setState({ starredIssues: { [workspace.id]: [] } });
    },
  });
});

type RunParams = {
  readonly step: PlanInputStep;
};

const runStep = async ({ step }: RunParams) => {
  const kit = voiceTestKit({ store, extra: commandMap, names: {} });
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return { step: store.getState().voicePlan?.steps[0], ports: kit.ports };
};

const STAR: PlanInputStep = { commandId: 'record.star', args: { record: RECORD_KEY } };

describe('record.star', () => {
  it('stars the named issue and undoes it by unstarring the same issue', async () => {
    const { step, ports } = await runStep({ step: STAR });

    expect(step?.describe).toBe('Star ACME-12 Retry webhooks on payments-api');
    expect(calls).toEqual([{ isStar: true }]);

    await store.getState().undoHistoryEntry({
      entryId: voiceTurnListOf({ state: store.getState() })[0]?.id ?? '',
      ports,
    });

    expect(calls).toEqual([{ isStar: true }, { isStar: false }]);
  });

  it('fails in plain words when the star does not save, and a retry stars it', async () => {
    shouldFail = true;

    const { step } = await runStep({ step: STAR });

    expect(step?.status).toBe('failed');
    expect(calls).toEqual([]);

    shouldFail = false;
    await store.getState().retryStep({
      planId: store.getState().voicePlan?.id ?? '',
      stepIndex: 0,
    });

    expect(calls).toEqual([{ isStar: true }]);
  });
});

describe('record.adapted', () => {
  it('refuses when no issue is open, before any card', async () => {
    const { step } = await runStep({
      step: { commandId: 'record.adapted', args: { verb: 'close' } },
    });

    expect(step?.status).toBe('failed');
    expect(step?.pending).toBeNull();
  });
});

describe('record.launch', () => {
  const project = aProject({ workspaceId: workspace.id, name: 'payments-api' });
  const other = aSession({ goal: 'Retry webhooks on payments-api', workspaceId: workspace.id });

  const launchPorts = () => ({
    launch: vi.fn(async (_params: StartLaunchParams) => undefined),
    discard: vi.fn(async (_params: DiscardParams) => undefined),
  });

  type LaunchParams = {
    readonly ports: ReturnType<typeof launchPorts>;
    readonly args: PlanInputStep['args'];
  };

  const runLaunch = async ({ ports, args }: LaunchParams) => {
    const extra = [
      recordLaunchOf({ ports }),
      ...commandMap.filter((command) => command.id !== 'record.launch'),
    ];
    const kit = voiceTestKit({ store, extra, names: {} });
    await store.getState().startPlan({
      utterance: 'lavora su ACME-12',
      ports: kit.ports,
      steps: [{ commandId: 'record.launch', args }],
    });
    return store.getState().voicePlan?.steps[0];
  };

  const confirm = async (): Promise<void> => {
    await store
      .getState()
      .confirmStep({ planId: store.getState().voicePlan?.id ?? '', stepIndex: 0 });
  };

  it('names the issue and the project, starts nothing before the yes, then links the issue', async () => {
    const createSession = vi.fn(async () => ({ session: other }));
    store.setState({ projects: [project], createSession });
    const ports = launchPorts();

    const step = await runLaunch({ ports, args: { record: RECORD_KEY, project: project.id } });

    expect(step?.pending?.kind === 'confirm' ? step.pending.text : '').toBe(
      'Start the Lead on payments-api from ACME-12: Retry webhooks on payments-api',
    );
    expect(createSession).not.toHaveBeenCalled();

    await confirm();

    expect(createSession).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: workspace.id,
        projectId: project.id,
        title: 'Retry webhooks on payments-api',
        externalTasks: [expect.objectContaining({ provider: 'jira', identifier: 'ACME-12' })],
      }),
    );
    expect(ports.launch).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: other.id, startKind: 'lead' }),
    );
  });

  it('starts with no project when the issue names none, as the normal start does', async () => {
    const createSession = vi.fn<CreateSession>(async () => ({ session: other }));
    store.setState({ projects: [project], createSession });
    const ports = launchPorts();

    const step = await runLaunch({ ports, args: { record: RECORD_KEY } });

    expect(step?.pending?.kind === 'confirm' ? step.pending.text : '').toBe(
      'Start the Lead from ACME-12: Retry webhooks on payments-api',
    );
    expect(createSession).not.toHaveBeenCalled();

    await confirm();

    expect(createSession).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: workspace.id,
        shouldPickFolders: true,
        title: 'Retry webhooks on payments-api',
        externalTasks: [
          {
            provider: 'jira',
            externalId: '10012',
            identifier: 'ACME-12',
            url: 'https://acme.example/browse/ACME-12',
            title: 'Retry webhooks on payments-api',
          },
        ],
      }),
    );
    expect(createSession.mock.calls[0]?.[0]).not.toHaveProperty('projectId');
    expect(ports.launch).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: other.id, startKind: 'lead' }),
    );
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
  });

  it('starts on the project of the issue when none is said', async () => {
    const createSession = vi.fn(async () => ({ session: other }));
    store.setState({
      projects: [project],
      createSession,
      inboxRecordIndex: { [workspace.id]: [{ ...RECORD, projectIds: [project.id] }] },
    });

    const step = await runLaunch({ ports: launchPorts(), args: { record: RECORD_KEY } });

    expect(step?.pending?.kind === 'confirm' ? step.pending.text : '').toBe(
      'Start the Lead on payments-api from ACME-12: Retry webhooks on payments-api',
    );
  });

  it('stops with the true reason when the said project is in another workspace', async () => {
    const elsewhere = aProject({
      workspaceId: aWorkspace({ name: 'Cascadia' }).id,
      name: 'ledger-core',
    });
    const createSession = vi.fn(async () => ({ session: other }));
    store.setState({ projects: [project, elsewhere], createSession });

    const step = await runLaunch({
      ports: launchPorts(),
      args: { record: RECORD_KEY, project: elsewhere.id },
    });

    expect(step?.status).toBe('failed');
    expect(step?.reason).toBe('ledger-core is in another workspace than ACME-12.');
    expect(createSession).not.toHaveBeenCalled();
  });

  it('opens the session of an issue that has one, with no card and no second session', async () => {
    const createSession = vi.fn<CreateSession>(async () => ({ session: other }));
    const navigate = vi.fn<ReturnType<StoryStore['getState']>['navigate']>();
    store.setState({
      projects: [project],
      sessions: [other],
      createSession,
      navigate,
      inboxRecordIndex: { [workspace.id]: [{ ...RECORD, linkedSessionId: other.id }] },
    });
    const ports = launchPorts();

    const step = await runLaunch({ ports, args: { record: RECORD_KEY, project: project.id } });

    expect(step?.commandId).toBe('record.openSession');
    expect(step?.pending).toBeNull();
    expect(step?.status).toBe('done');
    expect(step?.describe).toBe('Open the session of ACME-12 Retry webhooks on payments-api');
    expect(navigate).toHaveBeenCalledWith({ to: sessionPlace({ sessionId: other.id }) });
    expect(createSession).not.toHaveBeenCalled();
    expect(ports.launch).not.toHaveBeenCalled();
  });

  it('discards the new session when the Lead fails to start, then a retry asks again', async () => {
    const createSession = vi.fn(async () => ({ session: other }));
    store.setState({ projects: [project], createSession });
    const ports = launchPorts();
    ports.launch.mockRejectedValueOnce(new Error('no route'));
    const logError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await runLaunch({ ports, args: { record: RECORD_KEY, project: project.id } });
    await confirm();

    expect(store.getState().voicePlan?.steps[0]?.reason).toBe(
      'The session did not start. Nothing was kept.',
    );
    expect(ports.discard).toHaveBeenCalledWith({ sessionId: other.id });

    await store
      .getState()
      .retryStep({ planId: store.getState().voicePlan?.id ?? '', stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.pending?.kind).toBe('confirm');
    await confirm();

    expect(ports.launch).toHaveBeenCalledTimes(2);
    logError.mockRestore();
  });
});
