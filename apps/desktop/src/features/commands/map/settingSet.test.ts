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
import { EMPTY_OVERRIDES, aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import { useAwayAlertsStore } from '../../notifications/away/awayAlertsStore';
import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';
import { VOICE_SETTINGS } from './voiceSettings';
import { aReplyVoice } from '../../voice/testing/aReplyVoice';
import { riskOf } from '../riskOf';
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';

const HARBORLINE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const NORTHWIND = brandId<WorkspaceId>({ value: 'ws-northwind' });

type PatchParams = {
  readonly workspaceId: WorkspaceId;
  readonly patch: Record<string, unknown>;
};

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

const applyingPatch = () =>
  vi.fn(async ({ workspaceId, patch }: PatchParams) => {
    const previous = store.getState().workspaceOverrides[workspaceId] ?? EMPTY_OVERRIDES;
    store.setState({
      workspaceOverrides: {
        ...store.getState().workspaceOverrides,
        [workspaceId]: { ...previous, ...patch },
      },
    });
  });

beforeEach(async () => {
  await resetStoryStore();
  localStorage.clear();
  useAwayAlertsStore.getState().setBannerChoice({ choice: 'on' });
  store.setState({
    currentWorkspaceId: HARBORLINE,
    workspaces: [
      aWorkspace({ id: HARBORLINE, name: 'Harborline' }),
      aWorkspace({ id: NORTHWIND, name: 'Northwind' }),
    ],
    workspaceOverrides: {},
    patchWorkspaceOverrides: applyingPatch(),
  });
});

type RunParams = {
  readonly step: PlanInputStep;
};

const runStep = async ({ step }: RunParams) => {
  const kit = voiceTestKit({ store, extra: commandMap });
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return store.getState().voicePlan?.steps[0];
};

const planId = (): string => store.getState().voicePlan?.id ?? '';

const undoLatest = async (): Promise<boolean> => {
  const entry = voiceTurnListOf({ state: store.getState() })[0];
  return store.getState().undoHistoryEntry({
    entryId: entry?.id ?? '',
    ports: voiceTestKit({ store, extra: commandMap }).ports,
  });
};

describe('setting.set on a workspace setting', () => {
  it('writes a choice to the named workspace only', async () => {
    const step = await runStep({
      step: {
        commandId: 'setting.set',
        args: { setting: 'verbosity', value: 'brief', workspace: NORTHWIND },
      },
    });

    expect(step?.status).toBe('done');
    expect(store.getState().patchWorkspaceOverrides).toHaveBeenCalledExactlyOnceWith({
      workspaceId: NORTHWIND,
      patch: { defaultVerbosity: 'brief' },
    });
    expect(store.getState().workspaceOverrides[HARBORLINE]).toBeUndefined();
  });

  it.each([
    ['afterMerge', 'ask'],
    ['resolveOnGithub', 'off'],
  ])('asks before %s, which acts later than the phrase', async (setting, value) => {
    const def = VOICE_SETTINGS.find(({ key }) => key === setting);
    const read = def?.read({ state: store.getState(), workspaceId: HARBORLINE });
    const other = def?.options.find((option) => option !== read) ?? value;

    const step = await runStep({
      step: { commandId: 'setting.set', args: { setting, value: other, workspace: HARBORLINE } },
    });

    expect(step?.status).toBe('needs');
    expect(step?.pending).toMatchObject({ kind: 'confirm', verb: 'Change' });
    expect(store.getState().patchWorkspaceOverrides).not.toHaveBeenCalled();
  });

  it('writes a switch as a boolean', async () => {
    await runStep({
      step: {
        commandId: 'setting.set',
        args: { setting: 'attribution', value: 'off', workspace: HARBORLINE },
      },
    });

    expect(store.getState().workspaceOverrides[HARBORLINE]?.attributionFooter).toBe(false);
  });

  it('refuses a value the setting does not offer and writes nothing', async () => {
    const step = await runStep({
      step: {
        commandId: 'setting.set',
        args: { setting: 'verbosity', value: 'friendly', workspace: HARBORLINE },
      },
    });

    expect(step?.status).toBe('failed');
    expect(step?.reason).toContain('takes brief, normal, verbose');
    expect(store.getState().patchWorkspaceOverrides).not.toHaveBeenCalled();
  });

  it('says so when the setting already has that value', async () => {
    const step = await runStep({
      step: {
        commandId: 'setting.set',
        args: { setting: 'verbosity', value: 'normal', workspace: HARBORLINE },
      },
    });

    expect(step?.status).toBe('failed');
    expect(store.getState().patchWorkspaceOverrides).not.toHaveBeenCalled();
  });

  it('keeps the old value when the save fails and saves on the retry', async () => {
    store.setState({
      patchWorkspaceOverrides: vi.fn(async () => {
        throw new Error('disk full');
      }),
    });

    const failed = await runStep({
      step: {
        commandId: 'setting.set',
        args: { setting: 'verbosity', value: 'brief', workspace: HARBORLINE },
      },
    });

    expect(failed?.status).toBe('failed');
    expect(failed?.reason).toBe("Couldn't save the setting. It stays as it was.");
    expect(store.getState().workspaceOverrides[HARBORLINE]).toBeUndefined();

    store.setState({ patchWorkspaceOverrides: applyingPatch() });
    await store.getState().retryStep({ planId: planId(), stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
    expect(store.getState().workspaceOverrides[HARBORLINE]?.defaultVerbosity).toBe('brief');
  });

  it('undoes a setting that asked first without asking again', async () => {
    store.setState({
      patchWorkspaceOverrides: applyingPatch(),
      workspaceOverrides: { [HARBORLINE]: { ...EMPTY_OVERRIDES, afterMerge: 'ask' } },
    });
    const def = VOICE_SETTINGS.find(({ key }) => key === 'afterMerge');
    const other = def?.options.find((option) => option !== 'ask') ?? '';
    await runStep({
      step: {
        commandId: 'setting.set',
        args: { setting: 'afterMerge', value: other, workspace: HARBORLINE },
      },
    });
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });
    expect(store.getState().workspaceOverrides[HARBORLINE]?.afterMerge).not.toBe('ask');

    const isUndone = await undoLatest();

    expect(isUndone).toBe(true);
    expect(store.getState().workspaceOverrides[HARBORLINE]?.afterMerge).toBe('ask');
  });

  it('undoes back to the value it replaced', async () => {
    store.setState({
      workspaceOverrides: { [HARBORLINE]: { ...EMPTY_OVERRIDES, defaultVerbosity: 'verbose' } },
    });

    await runStep({
      step: {
        commandId: 'setting.set',
        args: { setting: 'verbosity', value: 'brief', workspace: HARBORLINE },
      },
    });
    const isUndone = await undoLatest();

    expect(isUndone).toBe(true);
    expect(store.getState().workspaceOverrides[HARBORLINE]?.defaultVerbosity).toBe('verbose');
  });
});

describe('setting.set on an app setting', () => {
  it('turns the away banner off and undoes it', async () => {
    const step = await runStep({
      step: { commandId: 'setting.set', args: { setting: 'awayBanner', value: 'off' } },
    });

    expect(step?.status).toBe('done');
    expect(useAwayAlertsStore.getState().bannerChoice).toBe('off');

    const isUndone = await undoLatest();

    expect(isUndone).toBe(true);
    expect(useAwayAlertsStore.getState().bannerChoice).toBe('on');
  });

  it('keeps the old value when the Mac does not keep the change', async () => {
    const setBadge = vi.spyOn(useAwayAlertsStore.getState(), 'setBadge').mockReturnValue(false);

    const step = await runStep({
      step: { commandId: 'setting.set', args: { setting: 'dockBadge', value: 'off' } },
    });

    expect(step?.status).toBe('failed');
    expect(useAwayAlertsStore.getState().isBadgeOn).toBe(true);
    setBadge.mockRestore();
  });

  it('saves a stored switch through the settings store and undoes it', async () => {
    const saveSetting = vi.fn(async (key: string, value: string) => {
      store.setState({ settings: { ...store.getState().settings, [key]: value } });
    });
    store.setState({ saveSetting });

    await runStep({
      step: { commandId: 'setting.set', args: { setting: 'plainTerminal', value: 'on' } },
    });

    expect(saveSetting).toHaveBeenCalledWith('terminal.plainRenderer', 'true');

    const isUndone = await undoLatest();

    expect(isUndone).toBe(true);
    expect(saveSetting).toHaveBeenLastCalledWith('terminal.plainRenderer', 'false');
  });
});

describe('setting.set on the voice in calls', () => {
  const inCalls = (value: string): RunParams => ({
    step: { commandId: 'setting.set', args: { setting: 'replyInCalls', value } },
  });

  const seedVoice = (settings: Readonly<Record<string, string>>): void =>
    store.setState({
      settings: { ...settings },
      voiceReplyVoices: {
        isSupported: true,
        voices: [aReplyVoice({ language: 'en', state: 'ready' })],
      },
    });

  it('turns it on and undoes it', async () => {
    seedVoice({ 'voice.reply': 'true' });

    const step = await runStep(inCalls('on'));

    expect(step?.status).toBe('done');
    expect(store.getState().settings['voice.replyInCalls']).toBe('true');
    expect(await undoLatest()).toBe(true);
    expect(store.getState().settings['voice.replyInCalls']).toBe('false');
  });

  it('turns it off', async () => {
    seedVoice({ 'voice.reply': 'true', 'voice.replyInCalls': 'true' });

    const step = await runStep(inCalls('off'));

    expect(step?.status).toBe('done');
    expect(store.getState().settings['voice.replyInCalls']).toBe('false');
  });

  it('says what is missing when answers are not read aloud', async () => {
    seedVoice({});

    const step = await runStep(inCalls('on'));

    expect(step?.status).toBe('failed');
    expect(step?.reason).toBe('Turn on Read answers aloud in Settings first.');
    expect(store.getState().settings['voice.replyInCalls']).toBeUndefined();
  });

  it('says so on a Mac with no voice', async () => {
    store.setState({ settings: {}, voiceReplyVoices: { isSupported: false, voices: [] } });

    expect((await runStep(inCalls('on')))?.reason).toBe('This Mac has no voice for the answers.');
  });
});

describe('setting.set gates', () => {
  it('is a reversible write and never reaches the permission mode', () => {
    const command = commandMap.find((candidate) => candidate.id === 'setting.set');

    expect(command === undefined ? null : riskOf({ command })).toBe('reversible');
    expect(command?.args['setting']?.choices).not.toContain('permissionMode');
  });
});
