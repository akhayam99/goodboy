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
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import type { PlanInputStep } from '../plan';
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';

const session = aSession({ goal: 'Retry webhooks' });

type Write = {
  readonly key: string;
  readonly value: string;
};

let store: StoryStore;
let writes: Write[];
let shouldFail: boolean;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  writes = [];
  shouldFail = false;
  store.setState({
    sessions: [session],
    currentSessionId: session.id,
    sessionSlots: {
      [session.id]: [{ key: 'goal', value: 'Retry webhooks on payments-api', enabled: true }],
    },
    upsertSessionSlot: async (_sessionId, key, value) => {
      if (shouldFail) {
        throw new Error('The database is busy');
      }
      writes.push({ key, value });
    },
  });
});

type RunParams = {
  readonly step: PlanInputStep;
};

const runStep = async ({ step }: RunParams) => {
  const commandMap = (await import('./commandMap')).COMMAND_MAP;
  const kit = voiceTestKit({ store, extra: commandMap, names: {} });
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return { step: store.getState().voicePlan?.steps[0], ports: kit.ports };
};

const EDIT: PlanInputStep = {
  commandId: 'contextSlot.edit',
  args: { session: session.id, section: 'goal', text: 'Retry failed webhooks only' },
};

describe('contextSlot.edit', () => {
  it('writes the named section of the named session', async () => {
    const { step } = await runStep({ step: EDIT });

    expect(step?.status).toBe('done');
    expect(writes).toEqual([{ key: 'goal', value: 'Retry failed webhooks only' }]);
  });

  it('undoes by writing the text it replaced', async () => {
    const { ports } = await runStep({ step: EDIT });

    await store.getState().undoHistoryEntry({
      entryId: voiceTurnListOf({ state: store.getState() })[0]?.id ?? '',
      ports,
    });

    expect(writes.at(-1)).toEqual({ key: 'goal', value: 'Retry webhooks on payments-api' });
  });

  it('fails without writing when the save fails, and a retry writes it', async () => {
    shouldFail = true;

    const { step } = await runStep({ step: EDIT });

    expect(step?.status).toBe('failed');
    expect(writes).toEqual([]);

    shouldFail = false;
    await store.getState().retryStep({
      planId: store.getState().voicePlan?.id ?? '',
      stepIndex: 0,
    });

    expect(writes).toEqual([{ key: 'goal', value: 'Retry failed webhooks only' }]);
  });

  it('refuses while the summary update runs', async () => {
    store.setState({
      summarizerStatus: {
        [session.id]: { status: 'running', lastUpdate: null, error: null, lastAttempt: null },
      },
    });

    const { step } = await runStep({ step: EDIT });

    expect(step?.status).toBe('failed');
    expect(writes).toEqual([]);
  });
});

describe('contextSlot.versions and contextSlot.visibility', () => {
  it('opens the versions of the named section', async () => {
    const opened = vi.fn();
    store.setState({ openContextDrawer: opened });

    await runStep({
      step: {
        commandId: 'contextSlot.versions',
        args: { session: session.id, section: 'summary' },
      },
    });

    expect(opened).toHaveBeenCalledWith({
      sessionId: session.id,
      section: 'summary',
      view: 'versions',
    });
  });

  it('answers who sees a section', async () => {
    const { step } = await runStep({
      step: { commandId: 'contextSlot.visibility', args: { session: session.id, section: 'goal' } },
    });

    expect(step?.outcome?.isOk === true ? step.outcome.answer?.headline : null).toMatch(/^Goal: /);
  });
});
