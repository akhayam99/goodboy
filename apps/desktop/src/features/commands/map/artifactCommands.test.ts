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
  type ArtifactId,
  type ArtifactStatus,
  type IsoDateTime,
  type ReportArtifact,
} from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import { PLAN_FIXTURE_PLANNER, PLAN_FIXTURE_SESSION } from '../../../test/planFixtures';
import type { PlanInputStep } from '../plan';
import { riskOf } from '../riskOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';

const AT = brandId<IsoDateTime>({ value: '2026-12-16T09:00:00.000Z' });
const REPORT_ID = brandId<ArtifactId>({ value: 'report-webhook-retries' });

type ReportParams = {
  readonly status: ArtifactStatus;
};

const reportOf = ({ status }: ReportParams): ReportArtifact => ({
  id: REPORT_ID,
  sessionId: PLAN_FIXTURE_SESSION,
  agentId: PLAN_FIXTURE_PLANNER,
  workflowRunId: null,
  kind: 'report',
  schemaVersion: 1,
  title: 'Webhook retries on payments-api',
  sourceFormat: 'markdown',
  sourceText: '# Webhook retries',
  metadata: { reportType: 'session-summary' },
  status,
  revision: 1,
  sourceTurnId: null,
  createdAt: AT,
  updatedAt: AT,
  openedAt: null,
});

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;
let deleted: string[];
let restored: string[];
let purged: string[];

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

type SeedParams = {
  readonly status: ArtifactStatus;
};

const seed = ({ status }: SeedParams): void => {
  store.setState({
    sessions: [aSession({ id: PLAN_FIXTURE_SESSION, goal: 'Retry webhooks' })],
    sessionArtifacts: { [PLAN_FIXTURE_SESSION]: [reportOf({ status })] },
    deleteArtifact: async ({ artifactId }) => {
      deleted.push(artifactId);
      store.setState({
        sessionArtifacts: { [PLAN_FIXTURE_SESSION]: [reportOf({ status: 'discarded' })] },
      });
      return 'active';
    },
    restoreArtifact: async ({ artifactId }) => {
      restored.push(artifactId);
      store.setState({
        sessionArtifacts: { [PLAN_FIXTURE_SESSION]: [reportOf({ status: 'active' })] },
      });
    },
    deleteArtifactPermanently: async ({ artifactId }) => {
      purged.push(artifactId);
    },
  });
};

beforeEach(async () => {
  await resetStoryStore();
  deleted = [];
  restored = [];
  purged = [];
  seed({ status: 'active' });
});

type RunParams = {
  readonly step: PlanInputStep;
};

const runStep = async ({ step }: RunParams) => {
  const kit = voiceTestKit({ store, extra: commandMap, names: {} });
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return { step: store.getState().voicePlan?.steps[0], ports: kit.ports };
};

const planId = (): string => store.getState().voicePlan?.id ?? '';

const stepNow = () => store.getState().voicePlan?.steps[0];

type IdParams = {
  readonly id: string;
};

const byId = ({ id }: IdParams): AnyVoiceCommand => {
  const found = commandMap.find((command) => command.id === id);
  if (found === undefined) {
    throw new Error(`missing ${id}`);
  }
  return found;
};

describe('the document commands', () => {
  it.each([
    'artifact.delete',
    'artifact.deletePermanently',
    'artifact.runPlan',
    'artifact.runAgain',
    'artifact.newVariant',
    'artifact.retry',
  ])('%s is confirm', (id) => {
    expect(riskOf({ command: byId({ id }) })).toBe('confirm');
  });
});

describe('artifact.delete', () => {
  const deleteStep: PlanInputStep = { commandId: 'artifact.delete', args: { artifact: REPORT_ID } };

  it('asks first, deletes nothing before yes, then moves the named document to Recently deleted', async () => {
    const { step } = await runStep({ step: deleteStep });

    expect(step?.pending?.kind).toBe('confirm');
    expect(step?.describe).toBe('Delete "Webhook retries on payments-api"');
    expect(deleted).toEqual([]);

    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(deleted).toEqual([REPORT_ID]);
  });

  it('deletes nothing when the plan is cancelled', async () => {
    await runStep({ step: deleteStep });

    await store.getState().cancelPlan({ planId: planId() });

    expect(deleted).toEqual([]);
  });

  it('undoes the delete by restoring the same document', async () => {
    const { ports } = await runStep({ step: deleteStep });
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    await store.getState().undoHistoryEntry({
      entryId: voiceTurnListOf({ state: store.getState() })[0]?.id ?? '',
      ports,
    });

    expect(restored).toEqual([REPORT_ID]);
  });
});

describe('artifact.deletePermanently', () => {
  it('asks first, then removes only the named deleted document, and cancel removes nothing', async () => {
    seed({ status: 'discarded' });
    const step: PlanInputStep = {
      commandId: 'artifact.deletePermanently',
      args: { artifact: REPORT_ID },
    };

    const first = await runStep({ step });

    expect(first.step?.pending?.kind).toBe('confirm');
    expect(purged).toEqual([]);

    await store.getState().cancelPlan({ planId: planId() });

    expect(purged).toEqual([]);

    await runStep({ step });
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(purged).toEqual([REPORT_ID]);
  });

  it('refuses a document that is not deleted', async () => {
    await runStep({
      step: { commandId: 'artifact.deletePermanently', args: { artifact: REPORT_ID } },
    });

    expect(stepNow()?.status).toBe('failed');
    expect(purged).toEqual([]);
  });
});

describe('artifact.restore', () => {
  it('restores the named deleted document at once', async () => {
    seed({ status: 'discarded' });

    await runStep({ step: { commandId: 'artifact.restore', args: { artifact: REPORT_ID } } });

    expect(stepNow()?.status).toBe('done');
    expect(restored).toEqual([REPORT_ID]);
  });
});

describe('artifact.stop and artifact.retry', () => {
  it('says there is nothing to stop when no document is being written', async () => {
    await runStep({
      step: { commandId: 'artifact.stop', args: { session: PLAN_FIXTURE_SESSION } },
    });

    expect(stepNow()?.status).toBe('failed');
  });
});
