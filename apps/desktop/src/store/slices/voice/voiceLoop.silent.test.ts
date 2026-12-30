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

import { getCapabilities } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProviderDisplayInfo } from '../../../features/providers/providers';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  lateCodeLanded,
  northwindFixture,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../storyHarness';
import { VOICE_CALL_LIMIT_MS } from './call/withCallLimit';
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';

type AuxCall = {
  readonly args: { readonly providerId: ProviderId; readonly runId: string };
};

type Call = AuxCall['args'] & { readonly answer: (text: string) => void };

type ProviderParams = { readonly id: ProviderId };

let store: StoryStore;
let kit: ReturnType<typeof voiceTestKit>;
let webhookId: string;
let calls: Array<Call>;

const summarize = ({ args }: AuxCall) =>
  new Promise((resolve) => {
    calls.push({
      ...args,
      answer: (text) =>
        resolve({
          stdout:
            args.providerId === 'anthropic'
              ? JSON.stringify({ result: text, subtype: 'success' })
              : text,
          stderr: '',
          exitCode: 0,
        }),
    });
  });

const providerOf = ({ id }: ProviderParams): ProviderDisplayInfo => ({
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

const mark = JSON.stringify({
  calls: [{ tool: 'test.mark', args: { sessionId: { spoken: 'the webhook one' } } }],
  final: true,
});

const markFirst = JSON.stringify({
  calls: [{ tool: 'test.mark', args: { sessionId: { spoken: 'the webhook one' } } }],
});

const say = (text: string) =>
  store.getState().submitUtterance({ text, language: 'en', source: 'typed', ports: kit.ports });

const cancelled = (): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls
    .filter(([command]) => command === 'summarize_cancel')
    .map(([, args]) => args);

const untilCalls = async (count: number): Promise<void> => {
  await lateCodeLanded();
  await vi.waitFor(() => expect(calls).toHaveLength(count));
};

beforeAll(async () => {
  store = await importStore();
  await import('./runVoiceLoop');
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  calls = [];
  stubStoryInvoke({
    summarize_session: summarize,
    summarize_cancel: null,
    voice_warm_start: () => {
      throw new Error('no warm process here');
    },
  });
  const fx = northwindFixture();
  webhookId = fx.s2.id;
  store.setState({
    ...fx.state,
    providers: [providerOf({ id: 'anthropic' }), providerOf({ id: 'codex' })],
  });
  kit = voiceTestKit({ store, names: { 'the webhook one': webhookId } });
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('a voice call that never answers', () => {
  it('is cancelled at the limit, and the next provider of the order answers', async () => {
    const pending = say('flag the webhook retry');
    await untilCalls(1);

    await vi.advanceTimersByTimeAsync(VOICE_CALL_LIMIT_MS - 1_000);
    expect(calls).toHaveLength(1);
    expect(cancelled()).toEqual([]);

    await vi.advanceTimersByTimeAsync(1_000);
    await untilCalls(2);
    calls[1]?.answer(mark);
    await pending;

    expect(calls.map((call) => call.providerId)).toEqual(['anthropic', 'codex']);
    expect(cancelled()).toEqual([{ runId: calls[0]?.runId }]);
    expect(kit.log).toEqual([`mark:${webhookId}`]);
  });

  it('is ignored when its answer comes late', async () => {
    const pending = say('flag the webhook retry');
    await untilCalls(1);
    await vi.advanceTimersByTimeAsync(VOICE_CALL_LIMIT_MS);
    await untilCalls(2);

    calls[0]?.answer(mark);
    await vi.advanceTimersByTimeAsync(0);
    expect(kit.log).toEqual([]);

    calls[1]?.answer(mark);
    await pending;
    await vi.advanceTimersByTimeAsync(VOICE_CALL_LIMIT_MS);
    expect(kit.log).toEqual([`mark:${webhookId}`]);
  });

  it('stops on Stop, cancels the call and asks nobody else', async () => {
    const pending = say('flag the webhook retry');
    await untilCalls(1);

    await store.getState().cancelVoiceLoop();
    expect(cancelled()).toEqual([{ runId: calls[0]?.runId }]);
    expect(store.getState().voiceLoop?.status ?? 'stopped').toBe('stopped');

    await vi.advanceTimersByTimeAsync(VOICE_CALL_LIMIT_MS * 2);
    await pending;
    expect(calls).toHaveLength(1);
    expect(store.getState().voiceSilentProviders).toEqual({});
    expect(kit.log).toEqual([]);
  });

  it('says so when nobody answers, and Retry asks again', async () => {
    const pending = say('flag the webhook retry');
    await untilCalls(1);
    await vi.advanceTimersByTimeAsync(VOICE_CALL_LIMIT_MS);
    await untilCalls(2);
    await vi.advanceTimersByTimeAsync(VOICE_CALL_LIMIT_MS);
    await pending;

    const heard = store.getState().voiceHeard;
    expect(heard).toMatchObject({
      verdict: 'failed',
      error: 'Claude and Codex took too long to answer.',
    });
    const [turn] = voiceTurnListOf({ state: store.getState() });
    expect(turn).toMatchObject({ status: 'failed', outcome: heard?.error });
    expect(cancelled()).toHaveLength(2);

    const again = store
      .getState()
      .retryHistoryEntry({ entryId: heard?.id ?? '', ports: kit.ports });
    await untilCalls(3);
    calls[2]?.answer(mark);
    await again;
    expect(kit.log).toEqual([`mark:${webhookId}`]);
  });

  it('is not asked first again for the next rounds of the phrase', async () => {
    const pending = say('flag the webhook retry');
    await untilCalls(1);
    await vi.advanceTimersByTimeAsync(VOICE_CALL_LIMIT_MS);
    await untilCalls(2);
    calls[1]?.answer(markFirst);
    await untilCalls(3);
    calls[2]?.answer(JSON.stringify({ calls: [{ tool: 'say', args: { text: 'Marked.' } }] }));
    await pending;

    expect(calls.map((call) => call.providerId)).toEqual(['anthropic', 'codex', 'codex']);
    expect(store.getState().helperProviderFailures).toEqual({});
  });

  it('keeps the step it did, with its undo, when the model goes silent after it', async () => {
    store.setState({ providers: [providerOf({ id: 'anthropic' })] });
    const pending = say('flag the webhook retry');
    await untilCalls(1);
    calls[0]?.answer(markFirst);
    await untilCalls(2);
    await vi.advanceTimersByTimeAsync(VOICE_CALL_LIMIT_MS);
    await pending;
    await vi.advanceTimersByTimeAsync(0);

    const [turn] = voiceTurnListOf({ state: store.getState() });
    expect(turn?.items.at(-1)).toEqual({
      kind: 'end',
      text: "Couldn't finish. Claude took too long to answer.",
      isStopped: true,
    });
    expect(store.getState().voiceLoop?.status).toBe('failed');
    expect(turn?.steps.map((step) => step.status)).toEqual(['done']);
    expect(store.getState().voiceHeard?.verdict).toBe('planned');
    expect(kit.log).toEqual([`mark:${webhookId}`]);
  });
});
