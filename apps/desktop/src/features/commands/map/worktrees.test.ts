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
import type { StorageFolder, StorageRemovalSummary } from '../../../store/slices/storage/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import type { PlanInputStep } from '../plan';
import { riskOf } from '../riskOf';
import type { AnyVoiceCommand } from '../voiceCommand';

const PATH = '/w/ledger-core-rates';

const FOLDER: StorageFolder = {
  path: PATH,
  repoRoot: '/repos/ledger-core',
  branch: 'hl/feat-rates',
  origin: 'archived',
  why: 'archived-session',
  sessionId: null,
  sessionGoal: 'Round rates half to even',
  mountId: null,
  revision: null,
  ledgerId: null,
  workspaceId: null,
  sessionActivityAt: null,
  sizeBytes: 1024,
  sizedAt: null,
  facts: {
    path: PATH,
    exists: true,
    isRegistered: true,
    branch: 'hl/feat-rates',
    lastCommitAt: null,
    localOnlyCommits: 0,
    changedFiles: 0,
    changedSample: null,
    ignoredFiles: 0,
    ignoredSample: null,
    reasons: [],
    verdict: 'safe',
  },
  keptAt: null,
  keptUntil: null,
};

const SUMMARY: StorageRemovalSummary = {
  removed: 1,
  freedBytes: 1024,
  kept: [],
  restorable: [],
  undo: null,
  isUndoing: false,
};

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({ storageFolders: [FOLDER] });
});

type RunParams = {
  readonly step: PlanInputStep;
};

const runStep = async ({ step }: RunParams) => {
  const kit = voiceTestKit({ store, extra: commandMap, names: {} });
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return store.getState().voicePlan?.steps[0];
};

const livePlanId = (): string => store.getState().voicePlan?.id ?? '';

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

const removeStep: PlanInputStep = { commandId: 'worktree.remove', args: { worktree: PATH } };
const keepStep: PlanInputStep = { commandId: 'worktree.keep', args: { worktree: PATH } };

describe('the worktree commands', () => {
  it('remove is confirm', () => {
    expect(riskOf({ command: byId({ id: 'worktree.remove' }) })).toBe('confirm');
  });

  it.each(['worktree.reveal', 'worktree.editor', 'worktree.terminalApp', 'worktree.learn'])(
    '%s only opens something and runs at once',
    (id) => {
      expect(riskOf({ command: byId({ id }) })).toBe('read');
    },
  );
});

describe('worktree.remove', () => {
  it('shows the card with the folder copy, removes nothing before the yes, then removes the named folder', async () => {
    const removeStorageFolders = vi.fn(async () => SUMMARY);
    store.setState({ removeStorageFolders });

    const step = await runStep({ step: removeStep });

    expect(step?.pending?.kind).toBe('confirm');
    expect(step?.describe).toBe('Remove the folder of hl/feat-rates');
    expect(removeStorageFolders).not.toHaveBeenCalled();

    await store.getState().confirmStep({ planId: livePlanId(), stepIndex: 0 });

    expect(removeStorageFolders).toHaveBeenCalledTimes(1);
    expect(removeStorageFolders).toHaveBeenCalledWith({ paths: [PATH], mode: 'safe' });
  });

  it('fails the step with the reason when the folder is kept, and removes it on the retry', async () => {
    const refused: StorageRemovalSummary = {
      ...SUMMARY,
      removed: 0,
      freedBytes: 0,
      kept: [{ kind: 'failed', path: PATH, message: 'the folder is locked by another app' }],
    };
    store.setState({ removeStorageFolders: vi.fn(async () => refused) });
    await runStep({ step: removeStep });

    await store.getState().confirmStep({ planId: livePlanId(), stepIndex: 0 });

    const failed = store.getState().voicePlan?.steps[0];
    expect(failed?.status).toBe('failed');
    expect(failed?.reason).toBe("Couldn't remove the folder of hl/feat-rates.");

    const removeStorageFolders = vi.fn(async () => SUMMARY);
    store.setState({ removeStorageFolders });
    await store.getState().retryStep({ planId: livePlanId(), stepIndex: 0 });
    const retried = store.getState().voicePlan?.steps[0];
    if (retried?.pending?.kind === 'confirm') {
      await store.getState().confirmStep({ planId: livePlanId(), stepIndex: 0 });
    }

    expect(removeStorageFolders).toHaveBeenCalledTimes(1);
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
  });

  it('a cancel removes nothing', async () => {
    const removeStorageFolders = vi.fn(async () => SUMMARY);
    store.setState({ removeStorageFolders });
    await runStep({ step: removeStep });

    await store.getState().cancelPlan({ planId: livePlanId() });

    expect(removeStorageFolders).not.toHaveBeenCalled();
  });

  it('refuses a folder that is still in use', async () => {
    const removeStorageFolders = vi.fn(async () => SUMMARY);
    store.setState({
      removeStorageFolders,
      storageFolders: [{ ...FOLDER, origin: 'in-use', why: 'active-session' }],
    });

    const step = await runStep({ step: removeStep });

    expect(step?.status).toBe('failed');
    expect(removeStorageFolders).not.toHaveBeenCalled();
  });
});

describe('worktree.keep', () => {
  it('keeps the named folder at once', async () => {
    const keepStorageFolder = vi.fn(async () => undefined);
    store.setState({ keepStorageFolder });

    const step = await runStep({ step: keepStep });

    expect(step?.status).toBe('done');
    expect(keepStorageFolder).toHaveBeenCalledWith({ path: PATH, days: null });
  });

  it('fails the step when the keep is not saved, and keeps on the retry', async () => {
    store.setState({
      keepStorageFolder: vi.fn(async () => {
        throw new Error('disk full');
      }),
    });

    const step = await runStep({ step: keepStep });

    expect(step?.status).toBe('failed');
    expect(store.getState().storageFolders[0]?.keptAt).toBeNull();

    const keepStorageFolder = vi.fn(async () => undefined);
    store.setState({ keepStorageFolder });
    await store.getState().retryStep({ planId: livePlanId(), stepIndex: 0 });

    expect(keepStorageFolder).toHaveBeenCalledTimes(1);
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
  });

  it('says the folder is gone instead of guessing another', async () => {
    store.setState({ storageFolders: [] });
    const keepStorageFolder = vi.fn(async () => undefined);
    store.setState({ keepStorageFolder, loadStorage: vi.fn(async () => undefined) });

    const step = await runStep({ step: keepStep });

    expect(step?.status).not.toBe('done');
    expect(keepStorageFolder).not.toHaveBeenCalled();
  });
});
