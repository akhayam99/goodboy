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
import { aWorkspace } from '@goodboy/types/testing';
import type { InboxRecord } from '../../inbox/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';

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
      entryId: store.getState().voiceHistory[0]?.id ?? '',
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
