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

import {
  codexFailedEnd,
  CODEX_LIMIT_MESSAGE,
  CONNECTOR_NOISE,
} from '@goodboy/core/provider-run-ends';
import { getCapabilities } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProviderDisplayInfo } from '../../../features/providers/providers';
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  northwindFixture,
  resetStoryStore,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../storyHarness';

type End = {
  readonly stdout: string;
  readonly stderr: string;
  readonly exitCode: number | null;
};

type AuxCall = {
  readonly args: { readonly providerId: ProviderId };
};

type ProviderParams = { readonly id: ProviderId };

const SAID = JSON.stringify({ calls: [{ tool: 'say', args: { text: 'Two agents run.' } }] });

const ANSWER: End = {
  stdout: JSON.stringify({ type: 'result', subtype: 'success', result: SAID }),
  stderr: '',
  exitCode: 0,
};

const CLAUDE_LIMIT: End = {
  stdout: JSON.stringify({
    type: 'result',
    subtype: 'success',
    is_error: true,
    result: "You've hit your limit",
  }),
  stderr: '',
  exitCode: 1,
};

let store: StoryStore;
let kit: ReturnType<typeof voiceTestKit>;
let asked: Array<ProviderId>;
let ends: Partial<Record<ProviderId, End>>;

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

const say = (text: string) =>
  store.getState().submitUtterance({ text, language: 'en', source: 'typed', ports: kit.ports });

const lastTurn = () => voiceTurnListOf({ state: store.getState() }).at(0);

const standInLines = (): ReadonlyArray<string> =>
  voiceTurnListOf({ state: store.getState() }).flatMap((turn) =>
    turn.items.flatMap((item) => (item.kind === 'standIn' ? [item.text] : [])),
  );

beforeAll(async () => {
  store = await importStore();
  await import('./runVoiceLoop');
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 25, 14, 27));
  asked = [];
  ends = { codex: codexFailedEnd({ message: CODEX_LIMIT_MESSAGE }), anthropic: ANSWER };
  stubStoryInvoke({
    summarize_session: async ({ args }: AuxCall) => {
      asked.push(args.providerId);
      return ends[args.providerId];
    },
    summarize_cancel: null,
    voice_warm_start: () => {
      throw new Error('no warm process here');
    },
  });
  const fx = northwindFixture();
  store.setState({
    ...fx.state,
    providers: [providerOf({ id: 'anthropic' }), providerOf({ id: 'codex' })],
  });
  const { workspaceId } = fx.s2;
  store.setState((state) => ({
    workspaceOverrides: {
      ...state.workspaceOverrides,
      [workspaceId]: {
        ...state.workspaceOverrides[workspaceId],
        taskModels: {
          voice_coordinator: { providerId: 'codex', model: 'gpt-5.6-luna', effort: 'low' },
        },
      },
    },
  }));
  kit = voiceTestKit({ store, names: { 'the webhook one': fx.s2.id } });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('a phrase whose hand picked provider is out', () => {
  it('is answered by the next provider, with one quiet line and the pick kept', async () => {
    await say('what is running right now');

    expect(asked).toEqual(['codex', 'anthropic']);
    expect(standInLines()).toEqual(['Codex is at its limit until 16:00. Claude answered.']);
    expect(lastTurn()).toMatchObject({ status: 'done' });
    expect(store.getState().notifications).toEqual([]);
  });

  it('skips it for the next phrases until it is back, without repeating the line', async () => {
    const message = CODEX_LIMIT_MESSAGE.replace('4:00 PM', '4:30 PM');
    ends = { ...ends, codex: codexFailedEnd({ message }) };
    await say('what is running right now');
    await say('what is running in the webhook one');

    expect(asked).toEqual(['codex', 'anthropic', 'anthropic']);
    expect(standInLines()).toEqual(['Codex is at its limit until 16:30. Claude answered.']);

    vi.setSystemTime(new Date(2026, 11, 25, 16, 31));
    ends = { codex: { stdout: SAID, stderr: CONNECTOR_NOISE, exitCode: 0 } };
    await say('what is running after the pause');

    expect(asked.at(-1)).toBe('codex');
  });

  it('says who is out and when the first one is back, and never asks twice', async () => {
    ends = { ...ends, anthropic: CLAUDE_LIMIT };

    await say('what is running right now');

    const heard = store.getState().voiceHeard;
    expect(asked).toEqual(['codex', 'anthropic']);
    expect(heard).toMatchObject({
      verdict: 'failed',
      error: 'Codex and Claude are at their limit. Codex is back at 16:00.',
    });
    expect(heard?.failure?.detail).toContain('rmcp::transport');
    expect(lastTurn()?.outcome).toBe(heard?.error);
  });

  it('does not run a refused provider again on Retry when it is the only one', async () => {
    store.setState({ providers: [providerOf({ id: 'codex' })] });
    await say('what is running right now');
    const id = store.getState().voiceHeard?.id ?? '';

    await store.getState().retryHistoryEntry({ entryId: id, ports: kit.ports });

    expect(asked).toEqual(['codex']);
    expect(store.getState().voiceHeard?.error).toBe('Codex is at its limit until 16:00.');
  });

  it('never reads the noise of a connector as a sign-in of the provider', async () => {
    ends = { codex: { stdout: '', stderr: CONNECTOR_NOISE, exitCode: 1 } };
    store.setState({ providers: [providerOf({ id: 'codex' })] });

    await say('what is running right now');

    expect(store.getState().voiceHeard).toMatchObject({
      verdict: 'failed',
      error: 'Codex stopped without a reason.',
      failure: { signIn: null },
    });
    expect(store.getState().providerAvailability.codex?.failure ?? null).toBeNull();
    expect(store.getState().providerHealth.codex.standing).not.toBe('signed_out');
  });

  it('offers the sign-in of the provider that asked for one', async () => {
    ends = {
      codex: codexFailedEnd({
        message:
          'unexpected status 401 Unauthorized: Your authentication token has been invalidated.',
      }),
    };
    store.setState({ providers: [providerOf({ id: 'codex' })] });

    await say('what is running right now');

    expect(store.getState().voiceHeard).toMatchObject({
      error: "Codex isn't signed in.",
      failure: { signIn: 'codex' },
    });
  });

  it('names both reasons when they differ, and offers the one sign-in that helps', async () => {
    ends = {
      ...ends,
      anthropic: { stdout: 'Not logged in · Please run /login', stderr: '', exitCode: 1 },
    };

    await say('what is running right now');

    expect(store.getState().voiceHeard).toMatchObject({
      error: "Codex is at its limit until 16:00. Claude isn't signed in.",
      failure: { signIn: 'anthropic' },
    });
  });
});
