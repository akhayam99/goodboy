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
import { getCapabilities } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { EMPTY_OVERRIDES } from '@goodboy/types/testing';
import type { ProviderDisplayInfo } from '../../../features/providers/providers';
import { selectTaskModel } from '../../runtime/models/selectTaskModel';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  northwindFixture,
  resetStoryStore,
  scriptedVoiceModel,
  storySpies,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../storyHarness';
import { voiceWarmPool } from './warm/voiceWarmPool';

type AskArgs = {
  readonly args: {
    readonly processId: string;
    readonly userMessage: string;
    readonly runId: string;
  };
};

type ProviderParams = {
  readonly id: ProviderId;
};

const connectedProvider = ({ id }: ProviderParams): ProviderDisplayInfo => ({
  id,
  binary: id,
  capabilities: getCapabilities({ id }),
  connection: 'connected',
  version: null,
  identity: null,
  label: id,
  error: null,
  docsUrl: '',
});

let store: StoryStore;
let kit: ReturnType<typeof voiceTestKit>;
let model: ReturnType<typeof scriptedVoiceModel>;

type RoundParams = {
  readonly tool: string;
  readonly isFinal: boolean;
};

const round = ({ tool, isFinal }: RoundParams): string =>
  JSON.stringify({
    calls: [{ tool, args: {} }],
    ...(isFinal ? { final: true } : {}),
  });

const sayText = JSON.stringify({
  calls: [{ tool: 'say', args: { text: 'Done.' } }],
});

const say = (text: string) =>
  store.getState().submitUtterance({ text, language: 'en', source: 'typed', ports: kit.ports });

const callsTo = (command: string) =>
  storySpies.tauriInvoke.mock.calls.filter(([name]) => name === command);

const isAskArgs = (value: unknown): value is AskArgs =>
  typeof value === 'object' && value !== null && 'args' in value;

const askArgs = (): ReadonlyArray<AskArgs['args']> =>
  callsTo('voice_warm_ask').flatMap(([, args]) => (isAskArgs(args) ? [args.args] : []));

const askMessages = (): ReadonlyArray<string> => askArgs().map((args) => args.userMessage);

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  voiceWarmPool.close();
  model = scriptedVoiceModel();
  stubStoryInvoke({ summarize_session: model.summarize, summarize_cancel: null });
  const fx = northwindFixture();
  store.setState(fx.state);
  kit = voiceTestKit({ store, names: { 'the webhook one': fx.s2.id } });
});

describe('the tool loop on a warm process', () => {
  it('sends the whole prompt first and only the new results in the next round', async () => {
    model.say({ text: round({ tool: 'look.sessions', isFinal: false }) });
    model.say({ text: sayText });

    await say('what is open right now');

    const [first, second] = askMessages();
    expect(askMessages()).toHaveLength(2);
    expect(first).toContain('Sentence: "what is open right now"');
    expect(second).toContain('New results:');
    expect(second).toContain('look.sessions');
    expect(second).not.toContain('Sentence:');
    expect(callsTo('summarize_session')).toHaveLength(2);
  });

  it('keeps both rounds of a phrase on one process and starts a spare when it ends', async () => {
    model.say({ text: round({ tool: 'look.sessions', isFinal: false }) });
    model.say({ text: sayText });

    await say('what is open right now');

    const processes = askArgs().map((args) => args.processId);
    expect(new Set(processes).size).toBe(1);
    const closed = () => callsTo('voice_warm_close').map(([, args]) => args);
    await vi.waitFor(() => expect(closed()).toContainEqual({ processId: processes[0] }));
    expect(callsTo('voice_warm_start').length).toBeGreaterThanOrEqual(2);
  });

  it('falls back to one-shot with the whole prompt when the warm process times out', async () => {
    stubStoryInvoke({
      summarize_session: model.summarize,
      summarize_cancel: null,
      voice_warm_ask: { outcome: 'timedOut', text: '', isError: false, firstByteMs: 0, totalMs: 0 },
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    model.say({ text: round({ tool: 'look.sessions', isFinal: false }) });
    model.say({ text: sayText });

    await say('what is open right now');

    expect(callsTo('voice_warm_ask')).toHaveLength(1);
    expect(model.prompts).toHaveLength(2);
    expect(model.prompts[0]?.userMessage).toContain('Sentence: "what is open right now"');
    expect(model.prompts[1]?.userMessage).toContain('Sentence: "what is open right now"');
    expect(store.getState().voiceLoop?.status ?? 'done').toBe('done');
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('keeps every phrase on the warm provider when Auto is tilted to another one', async () => {
    const fx = northwindFixture();
    store.setState({
      ...fx.state,
      currentSessionId: fx.s2.id,
      providers: [connectedProvider({ id: 'anthropic' }), connectedProvider({ id: 'codex' })],
      workspaceOverrides: {
        [fx.s2.workspaceId]: {
          ...EMPTY_OVERRIDES,
          providerPool: [
            { id: 'codex', state: 'on' },
            { id: 'anthropic', state: 'on' },
          ],
        },
      },
    });
    expect(
      selectTaskModel({
        state: store.getState(),
        sessionId: fx.s2.id,
        task: 'voice_coordinator',
      }).providerId,
    ).toBe('codex');

    for (const text of ['what is open right now', 'and now', 'once more']) {
      model.say({ text: sayText });
      await say(text);
    }

    expect(askArgs()).toHaveLength(3);
    const started = callsTo('voice_warm_start').map(([, args]) => args);
    expect(started.length).toBeGreaterThan(0);
    for (const args of started) {
      expect(args).toMatchObject({ args: { providerId: 'anthropic' } });
    }
  });
});
