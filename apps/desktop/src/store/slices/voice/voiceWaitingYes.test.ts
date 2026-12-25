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
import { VOICE_CONFIRM } from '../../../features/commands/map/voiceConfirm';
import { commandFromStoreWrite } from '../../../features/commands/wrap/commandFromStoreWrite';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  northwindFixture,
  resetStoryStore,
  scriptedVoiceModel,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../storyHarness';

type StartParams = {
  readonly commandId: string;
};

let store: StoryStore;
let kit: ReturnType<typeof voiceTestKit>;
let model: ReturnType<typeof scriptedVoiceModel>;
let fx: ReturnType<typeof northwindFixture>;

const updateMain = commandFromStoreWrite<Record<never, never>>({
  command: {
    id: 'test.update',
    phrases: { it: ['prova'], en: ['test'] },
    area: 'test',
    page: 'anywhere',
    args: {},
    effect: 'write',
    risk: 'act',
    undo: 'none',
    pre: () => null,
    confirmNow: () => ({ text: 'Update main of ledger-core', verb: 'Update' }),
    describe: () => 'Update main of ledger-core',
    run: async () => {
      kit.log.push('update');
      return { isOk: true, touched: [] };
    },
  },
});

const wait = ({ commandId }: StartParams) =>
  store.getState().startPlan({
    utterance: 'test',
    ports: kit.ports,
    steps: [{ commandId, args: commandId === 'test.send' ? { sessionId: fx.s2.id } : {} }],
  });

const say = (text: string) =>
  store.getState().submitUtterance({ text, language: 'it', source: 'voice', ports: kit.ports });

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  model = scriptedVoiceModel();
  stubStoryInvoke({ summarize_session: model.summarize, summarize_cancel: null });
  fx = northwindFixture();
  store.setState(fx.state);
  kit = voiceTestKit({ store, extra: [VOICE_CONFIRM, updateMain] });
});

describe('a yes with other words around it', () => {
  it.each([
    'Sì',
    'Sia, per favore',
    'vai',
    'procedi',
    'Ok, vai',
    'va bene, vai',
    'Sì, vai pure',
    'Sia, aggiorna pure ledger-core',
    'sì, aggiorna ledger core',
    'yes, go ahead please',
    'yes, update main',
  ])('runs the step that waits on "%s"', async (text) => {
    await wait({ commandId: 'test.update' });

    await say(text);

    expect(kit.log).toEqual(['update']);
    expect(model.prompts).toEqual([]);
  });

  it.each([
    'sì, ma prima mostrami il diff',
    'ok, non farlo',
    'ok, apri il calendario',
    'ok, vai alla sessione',
    'vai su main',
    'sì, aggiorna notify-relay',
    'yes, but wait',
  ])('takes "%s" as a new phrase and runs nothing', async (text) => {
    await wait({ commandId: 'test.update' });

    await say(text);

    expect(kit.log).toEqual([]);
  });

  it.each(['vai', 'procedi', 'Sia, vai', 'ok vai pure', 'sì, dai'])(
    'keeps a step that sends waiting on "%s" and names the word it heard',
    async (text) => {
      await wait({ commandId: 'test.send' });

      await say(text);

      expect(kit.log).toEqual([]);
      expect(store.getState().voicePlan?.steps[0]?.status).toBe('needs');
      expect(store.getState().voiceConfirmWait?.refusedWord).not.toBeNull();
      expect(model.prompts).toEqual([]);
    },
  );

  it('never sends on two yes words that the strict rule did not take before', async () => {
    await wait({ commandId: 'test.send' });

    await say('ok, sì');

    expect(kit.log).toEqual([]);
  });

  it('sends on its own word after a yes', async () => {
    await wait({ commandId: 'test.send' });

    await say('sì, manda');

    expect(kit.log).toEqual([`send:${fx.s2.id}`]);
  });
});
