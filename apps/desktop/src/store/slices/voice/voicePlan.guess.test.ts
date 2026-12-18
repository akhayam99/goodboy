vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../storyHarness';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import { understandUtterance } from './understandUtterance';
import { voiceTurnListOf } from '../../../features/voice/voiceTurnListOf';

const A = aSession({ goal: 'Refund the duplicate payout' });
const B = aSession({ goal: 'Retry the webhook in payments-api' });

let store: StoryStore;
let kit: ReturnType<typeof voiceTestKit>;
let commands: ReadonlyArray<AnyVoiceCommand>;
let themeOf: () => string;
let restoreTheme: () => void;

beforeAll(async () => {
  store = await importStore();
  commands = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
  const theme = await import('../../../shared/lib/theme');
  themeOf = () => theme.useThemeStore.getState().preference;
  restoreTheme = () => theme.switchTheme({ to: 'dark' });
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  restoreTheme();
  store.setState({ sessions: [A, B], currentSessionId: A.id });
  kit = voiceTestKit({ store });
  kit = { ...kit, ports: { ...kit.ports, commands: [...commands, ...kit.ports.commands] } };
});

const planOf = () => store.getState().voicePlan;

describe('a plan the model guessed', () => {
  it('runs an act step at once and puts it back on undo', async () => {
    await store.getState().startPlan({
      utterance: 'metti il tema chiaro',
      ports: kit.ports,
      steps: [{ commandId: 'theme.set', args: { theme: 'light' } }],
    });

    expect(themeOf()).toBe('light');
    expect(planOf()?.status).toBe('done');

    await store.getState().undoHistoryEntry({
      entryId: voiceTurnListOf({ state: store.getState() })[0]?.id ?? '',
      ports: kit.ports,
    });

    expect(themeOf()).toBe('dark');
  });

  it('still waits for its verb on a confirm step and runs it only after confirmStep', async () => {
    const planId = await store.getState().startPlan({
      utterance: 'manda quella dei webhook',
      ports: kit.ports,
      steps: [{ commandId: 'test.send', args: { sessionId: B.id } }],
    });

    expect(kit.log).toEqual([]);
    expect(planOf()?.steps[0]?.pending).toEqual({
      kind: 'confirm',
      text: `Send to ${B.id}`,
      verb: 'Send',
    });

    await store.getState().confirmStep({ planId, stepIndex: 0 });

    expect(kit.log).toEqual([`send:${B.id}`]);
    expect(planOf()?.status).toBe('done');
  });

  it('leaves everything as it was when the developer cancels a confirm step', async () => {
    const planId = await store.getState().startPlan({
      utterance: 'manda quella dei webhook',
      ports: kit.ports,
      steps: [{ commandId: 'test.send', args: { sessionId: B.id } }],
    });

    await store.getState().cancelPlan({ planId });

    expect(kit.log).toEqual([]);
    expect(planOf()?.status).toBe('cancelled');
  });

  it('moves around at once, since going somewhere changes nothing', async () => {
    await store.getState().startPlan({
      utterance: 'portami su quella dei webhook',
      ports: kit.ports,
      steps: [{ commandId: 'test.navigate', args: { sessionId: B.id } }],
    });

    expect(kit.log).toEqual([`navigate:${B.id}`]);
    expect(planOf()?.status).toBe('done');
  });

  it('marks only the plans that came from the model as guessed', async () => {
    const steps = [{ commandId: 'test.mark' as const, args: { sessionId: B.id } }];
    const route = await understandUtterance({
      text: 'qualcosa che nessuna frase conosce',
      language: 'it',
      ports: { ...kit.ports, understand: async () => null },
      coordinate: async () => ({ kind: 'steps', steps }),
    });

    expect(route).toEqual({ kind: 'steps', steps, isGuessed: true });
  });

  it('drops a guessed plan that answers a send with a command that asks nothing', async () => {
    const route = await understandUtterance({
      text: 'manda il riepilogo a Robin Hale',
      language: 'it',
      ports: { ...kit.ports, understand: async () => null },
      coordinate: async () => ({
        kind: 'steps',
        steps: [{ commandId: 'test.mark', args: { sessionId: B.id } }],
      }),
    });

    expect(route).toEqual({ kind: 'notUnderstood' });
    expect(kit.log).toEqual([]);
  });

  it('keeps a guessed send when its command asks before it runs', async () => {
    const steps = [{ commandId: 'test.send', args: { sessionId: B.id } }];
    const route = await understandUtterance({
      text: 'manda il riepilogo a Robin Hale',
      language: 'it',
      ports: { ...kit.ports, understand: async () => null },
      coordinate: async () => ({ kind: 'steps', steps }),
    });

    expect(route).toEqual({ kind: 'steps', steps, isGuessed: true });
  });

  it('keeps one step when the model repeats the same step for one thing said', async () => {
    const step = { commandId: 'test.navigate', args: { sessionId: B.id } };
    const route = await understandUtterance({
      text: 'vai indietro di una settimana',
      language: 'it',
      ports: { ...kit.ports, understand: async () => null },
      coordinate: async () => ({ kind: 'steps', steps: [step, step, step] }),
    });

    expect(route).toEqual({ kind: 'steps', steps: [step], isGuessed: true });
  });
});
