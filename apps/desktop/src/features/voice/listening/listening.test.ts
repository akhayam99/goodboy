// @vitest-environment happy-dom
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
vi.mock('../loadAssistantPane', () => ({ loadAssistantPane: () => Promise.resolve() }));

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { VOICE_CANCEL } from '../../commands/map/voiceCancel';
import { VOICE_CONFIRM } from '../../commands/map/voiceConfirm';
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
} from '../../../store/storyHarness';
import { selectGridTool } from '../../../store/slices/drawer/selectGridTool';
import { STORAGE_KEYS } from '../../../shared/lib/storage-keys';
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';
import { hearTranscript } from '../hearTranscript';
import type { VoiceListenStop, VoiceTranscript } from '../voiceTypes';
import { hearListenState } from './hearListenState';
import { LISTEN_NOTES } from './listenNotes';
import { setListeningAway } from './setListeningAway';
import { startListening } from './startListening';
import { toggleListening } from './toggleListening';

const LISTEN = 'voice-listen-1';

let store: StoryStore;
let kit: ReturnType<typeof voiceTestKit>;
let model: ReturnType<typeof scriptedVoiceModel>;
let fx: ReturnType<typeof northwindFixture>;

type Gate = {
  readonly promise: Promise<void>;
  readonly open: () => void;
};

const gateOf = (): Gate => {
  let open: () => void = () => undefined;
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { promise, open };
};

const spokenArgs = { sessionId: { spoken: 'the webhook one' } };

type CallParams = {
  readonly tool: string;
};

const callOf = ({ tool }: CallParams): string =>
  JSON.stringify({ calls: [{ tool, args: spokenArgs }], final: true });

const sayText = (text: string): string =>
  JSON.stringify({ calls: [{ tool: 'say', args: { text } }] });

const callsTo = (command: string): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls.filter((call) => call[0] === command).map((call) => call[1]);

type HearParams = Partial<VoiceTranscript> & {
  readonly seq: number;
};

const hear = ({ seq, ...rest }: HearParams): Promise<void> =>
  hearTranscript({
    transcript: {
      captureId: LISTEN,
      committed: '',
      pendingWords: 0,
      language: 'en',
      isFinal: false,
      phrase: { id: `voice-phrase-1-${seq}`, startedAtMs: 0, endedAtMs: 0 },
      ...rest,
    },
    getState: store.getState,
    loadPorts: () => Promise.resolve(kit.ports),
  });

type EngineParams = {
  readonly start: () => unknown;
};

const stubEngine = ({ start }: EngineParams): void =>
  stubStoryInvoke({
    summarize_session: model.summarize,
    summarize_cancel: null,
    voice_engine_warm: null,
    voice_listen_start: start,
    voice_listen_pause: () => null,
    voice_listen_resume: () => null,
    voice_listen_stop: () => null,
  });

const listen = (): Promise<void> => startListening({ getState: store.getState });

type StopParams = {
  readonly reason: VoiceListenStop;
  readonly listenId?: string;
};

const engineStops = ({ reason, listenId = LISTEN }: StopParams): void =>
  hearListenState({
    listen: { listenId, state: 'stopped', reason },
    getState: store.getState,
  });

const saidTurns = (): ReadonlyArray<string> =>
  voiceTurnListOf({ state: store.getState() }).map((turn) => turn.said);

const asked = (): ReadonlyArray<string> => model.prompts.map((prompt) => prompt.userMessage);

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  model = scriptedVoiceModel();
  stubEngine({ start: () => ({ listenId: LISTEN }) });
  fx = northwindFixture();
  store.setState(fx.state);
  kit = voiceTestKit({
    store,
    names: { 'the webhook one': fx.s2.id },
    extra: [VOICE_CONFIRM, VOICE_CANCEL],
  });
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  localStorage.setItem(STORAGE_KEYS.voiceListenTold, '1');
});

describe('turning listening on and off', () => {
  it('starts once, opens the chat and shows the mic on', async () => {
    await listen();

    expect(callsTo('voice_listen_start')).toHaveLength(1);
    expect(store.getState().voiceListening).toMatchObject({ listenId: LISTEN, state: 'listening' });
    expect(selectGridTool({ state: store.getState(), kind: 'assistant' })).not.toBeNull();
  });

  it('says once, the first time it is turned on, where every phrase goes', async () => {
    localStorage.removeItem(STORAGE_KEYS.voiceListenTold);
    await listen();
    expect(store.getState().voiceListenNote).toEqual({ text: LISTEN_NOTES.sends, isFault: false });
    expect(LISTEN_NOTES.sends).toContain('every phrase it hears goes as text to the AI provider');

    toggleListening({ getState: store.getState });
    await listen();
    expect(store.getState().voiceListenNote).toBeNull();
  });

  it('keeps that line for the first start that works', async () => {
    localStorage.removeItem(STORAGE_KEYS.voiceListenTold);
    stubEngine({
      start: () => Promise.reject({ kind: 'failed', message: 'The microphone did not open.' }),
    });
    await listen();
    expect(store.getState().voiceListening).toBeNull();

    stubEngine({ start: () => ({ listenId: LISTEN }) });
    await listen();
    expect(store.getState().voiceListenNote).toEqual({ text: LISTEN_NOTES.sends, isFault: false });
  });

  it('a start pressed twice opens one listening', async () => {
    const first = listen();
    const second = listen();
    await Promise.all([first, second]);

    expect(callsTo('voice_listen_start')).toHaveLength(1);
  });

  it('a second click turns it off with no line in the chat', async () => {
    await listen();
    toggleListening({ getState: store.getState });

    expect(store.getState().voiceListening).toBeNull();
    expect(store.getState().voiceListenNote).toBeNull();
    expect(callsTo('voice_listen_stop')).toEqual([{ windowLabel: 'main', listenId: LISTEN }]);
  });

  it('a click off while the engine still starts closes it when it answers', async () => {
    const gate = gateOf();
    stubEngine({
      start: async () => {
        await gate.promise;
        return { listenId: LISTEN };
      },
    });
    const starting = listen();
    toggleListening({ getState: store.getState });
    gate.open();
    await starting;

    expect(store.getState().voiceListening).toBeNull();
    expect(callsTo('voice_listen_stop')).toEqual([{ windowLabel: 'main', listenId: LISTEN }]);
  });

  it('says why it stopped only when the person did not do it', async () => {
    await listen();
    engineStops({ reason: 'quiet' });
    expect(store.getState().voiceListening).toBeNull();
    expect(store.getState().voiceListenNote).toEqual({ text: LISTEN_NOTES.quiet, isFault: false });

    await listen();
    expect(store.getState().voiceListenNote).toBeNull();
    engineStops({ reason: 'moved' });
    expect(store.getState().voiceListenNote?.text).toBe(LISTEN_NOTES.moved);

    await listen();
    engineStops({ reason: 'stopped' });
    expect(store.getState().voiceListenNote).toBeNull();
  });

  it('drops a late stop of an older listening', async () => {
    await listen();
    engineStops({ reason: 'quiet', listenId: 'voice-listen-0' });

    expect(store.getState().voiceListening?.listenId).toBe(LISTEN);
    expect(store.getState().voiceListenNote).toBeNull();
  });
});

describe('faults when the click cannot listen', () => {
  it('a blocked microphone shows the same guidance as the hold path', async () => {
    stubEngine({
      start: () => {
        throw { kind: 'denied', message: 'the microphone is blocked for Goodboy' };
      },
    });
    await listen();

    expect(store.getState().voiceListening).toBeNull();
    expect(store.getState().voiceMic).toBe('blocked');
  });

  it('a speech model still downloading shows the download notice', async () => {
    stubEngine({
      start: () => {
        throw { kind: 'model_downloading', message: 'downloading' };
      },
    });
    await listen();

    expect(store.getState().voiceMic).toBe('downloading');
  });

  it('a meeting being recorded says why and that holding still works', async () => {
    stubEngine({
      start: () => {
        throw { kind: 'meeting_recording', message: 'a meeting is being recorded' };
      },
    });
    await listen();

    expect(store.getState().voiceListening).toBeNull();
    expect(store.getState().voiceListenNote).toEqual({
      text: LISTEN_NOTES.meeting,
      isFault: false,
    });
    expect(LISTEN_NOTES.meeting).toMatch(/^A meeting is being recorded\. Hold .+ to talk\.$/);
  });

  it('a missing speech model shows its error', async () => {
    stubEngine({
      start: () => {
        throw { kind: 'unavailable', message: 'The speech model is missing.' };
      },
    });
    await listen();

    expect(store.getState().voiceListenNote).toEqual({
      text: 'The speech model is missing.',
      isFault: true,
    });
  });

  it('a microphone that goes away stops it with a line', async () => {
    await listen();
    engineStops({ reason: 'device_lost' });

    expect(store.getState().voiceListenNote).toEqual({
      text: LISTEN_NOTES.deviceLost,
      isFault: true,
    });
  });
});

describe('another app in front', () => {
  it('pauses when Goodboy goes back and resumes when it returns, with no line', async () => {
    await listen();
    await setListeningAway({ isAway: true, getState: store.getState });
    expect(callsTo('voice_listen_pause')).toEqual([{ windowLabel: 'main', listenId: LISTEN }]);

    await setListeningAway({ isAway: false, getState: store.getState });
    expect(callsTo('voice_listen_resume')).toEqual([{ windowLabel: 'main', listenId: LISTEN }]);
    expect(store.getState().voiceListenNote).toBeNull();
  });

  it('never resumes a listening the person turned off while away', async () => {
    await listen();
    await setListeningAway({ isAway: true, getState: store.getState });
    toggleListening({ getState: store.getState });
    await setListeningAway({ isAway: false, getState: store.getState });

    expect(callsTo('voice_listen_resume')).toEqual([]);
    expect(store.getState().voiceListening).toBeNull();
  });

  it('closes the mic when another app came in front while it was starting', async () => {
    const gate = gateOf();
    stubEngine({
      start: async () => {
        await gate.promise;
        return { listenId: LISTEN };
      },
    });
    const starting = listen();
    await setListeningAway({ isAway: true, getState: store.getState });
    expect(callsTo('voice_listen_pause')).toEqual([]);
    gate.open();
    await starting;

    expect(callsTo('voice_listen_pause')).toEqual([{ windowLabel: 'main', listenId: LISTEN }]);
    expect(store.getState().voiceListening?.isAway).toBe(true);
  });

  it('starts paused when Goodboy is not in front', async () => {
    vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    await listen();

    expect(callsTo('voice_listen_pause')).toHaveLength(1);
    expect(store.getState().voiceListening?.isAway).toBe(true);
  });
});

describe('a phrase while it listens', () => {
  it('shows the words as they come, then becomes the message and runs once', async () => {
    model.say({ text: sayText('Two sessions wait.') });
    await listen();

    await hear({ seq: 1, committed: 'which sessions', pendingWords: 2 });
    expect(store.getState().voiceSpoken).toMatchObject([
      { said: 'which sessions', pendingWords: 2, isFinal: false },
    ]);

    await hear({ seq: 1, committed: 'which sessions wait on me', isFinal: true });
    await vi.waitFor(() => expect(saidTurns()).toEqual(['which sessions wait on me']));

    expect(store.getState().voiceSpoken).toEqual([]);
    expect(model.prompts).toHaveLength(1);
  });

  it('a phrase that gives no words leaves nothing behind', async () => {
    await listen();
    await hear({ seq: 1, committed: 'uh', pendingWords: 1 });
    await hear({ seq: 1, committed: '', isFinal: true });

    expect(store.getState().voiceSpoken).toEqual([]);
    expect(store.getState().voiceHeard).toBeNull();
    expect(model.prompts).toHaveLength(0);
  });

  it('says so when a phrase could not be turned into words, and keeps listening', async () => {
    await listen();
    await hear({ seq: 1, committed: 'open the', pendingWords: 1 });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await hear({ seq: 1, isFinal: true, error: 'decoder crashed' });
    expect(warn).toHaveBeenCalledWith('voice phrase transcription failed: decoder crashed');
    warn.mockRestore();

    expect(store.getState().voiceSpoken).toEqual([]);
    expect(store.getState().voiceListenNote).toEqual({ text: LISTEN_NOTES.unheard, isFault: true });
    expect(store.getState().voiceListening).not.toBeNull();
  });

  it('never draws a second bubble for a phrase that already ended', async () => {
    model.say({ text: sayText('Done.') });
    await listen();
    await hear({ seq: 1, committed: 'show the board', isFinal: true });
    await hear({ seq: 1, committed: 'show the', pendingWords: 1 });
    await hear({ seq: 1, committed: 'show the board', isFinal: true });
    await vi.waitFor(() => expect(saidTurns()).toEqual(['show the board']));

    expect(store.getState().voiceSpoken).toEqual([]);
    expect(model.prompts).toHaveLength(1);
  });

  it('drops a phrase of an older listening and a phrase that lands after off', async () => {
    await listen();
    await hear({ seq: 1, captureId: 'voice-listen-0', committed: 'old words', isFinal: true });
    expect(store.getState().voiceSpoken).toEqual([]);

    await hear({ seq: 2, committed: 'half a', pendingWords: 1 });
    toggleListening({ getState: store.getState });
    expect(store.getState().voiceSpoken).toEqual([]);
    await hear({ seq: 2, committed: 'half a phrase', isFinal: true });

    expect(store.getState().voiceSpoken).toEqual([]);
    expect(model.prompts).toHaveLength(0);
  });

  it('belongs to the workspace where it started', async () => {
    model.say({ text: sayText('Done.') });
    const startedIn = store.getState().currentWorkspaceId;
    await listen();
    await hear({ seq: 1, committed: 'show', pendingWords: 1 });
    store.setState({
      currentWorkspaceId: brandId<WorkspaceId>({ value: 'workspace-cascadia' }),
      currentSessionId: null,
    });
    await hear({ seq: 1, committed: 'show the board', isFinal: true });
    await vi.waitFor(() => expect(Object.keys(store.getState().voiceTurns)).toHaveLength(1));

    expect(Object.values(store.getState().voiceTurns)[0]?.workspaceId).toBe(startedIn);
  });

  it('a hold phrase while it listens takes the hold path and keeps listening on', async () => {
    model.say({ text: sayText('Done.') });
    await listen();
    store.getState().voiceListen({ captureId: 'cap-1' });
    await hearTranscript({
      transcript: {
        captureId: 'cap-1',
        committed: 'show the board',
        pendingWords: 0,
        language: 'en',
        isFinal: true,
      },
      getState: store.getState,
      loadPorts: () => Promise.resolve(kit.ports),
    });

    expect(saidTurns()).toEqual(['show the board']);
    expect(store.getState().voiceListening?.listenId).toBe(LISTEN);
  });
});

describe('talking while Goodboy works', () => {
  it('joins the new words to the phrase when nothing ran yet, and runs once', async () => {
    const gate = gateOf();
    model.say({ text: sayText('Old answer.'), gate: gate.promise });
    model.say({ text: sayText('Both done.') });
    await listen();

    await hear({ seq: 1, committed: 'archive the finished sessions', isFinal: true });
    await vi.waitFor(() => expect(model.prompts).toHaveLength(1));
    await hear({ seq: 2, committed: 'of payments-api', isFinal: true });
    await vi.waitFor(() => expect(model.prompts).toHaveLength(2));

    expect(asked()[1]).toContain('archive the finished sessions of payments-api');
    gate.open();
    await vi.waitFor(() => expect(store.getState().voiceLoop?.status).toBe('done'));
    expect(saidTurns()).toEqual(['archive the finished sessions of payments-api']);
    expect(store.getState().voiceSpoken).toEqual([]);
    expect(store.getState().voiceLoop?.items.map((item) => item.kind)).toEqual(['answer']);
  });

  it('queues the phrase as the next message when something already ran', async () => {
    model.say({ text: callOf({ tool: 'test.hold' }) });
    model.say({ text: sayText('Second answer.') });
    await listen();

    await hear({ seq: 1, committed: 'hold the webhook one', isFinal: true });
    await vi.waitFor(() => expect(kit.log).toEqual([`hold:start:${fx.s2.id}`]));
    await hear({ seq: 2, committed: 'then show the board', isFinal: true });
    await hear({ seq: 3, committed: 'and the calendar', isFinal: true });
    await vi.waitFor(() =>
      expect(store.getState().voiceSpoken.map((spoken) => spoken.said)).toEqual([
        'then show the board',
        'and the calendar',
      ]),
    );
    expect(model.prompts).toHaveLength(1);

    kit.release();
    await vi.waitFor(() => expect(store.getState().voiceSpoken).toEqual([]), { timeout: 4000 });
    await vi.waitFor(() => expect(saidTurns()).toHaveLength(3), { timeout: 4000 });

    expect(kit.log).toEqual([`hold:start:${fx.s2.id}`, `hold:end:${fx.s2.id}`]);
    expect([...saidTurns()].reverse()).toEqual([
      'hold the webhook one',
      'then show the board',
      'and the calendar',
    ]);
  });

  it('a spoken yes answers the confirm that waits', async () => {
    model.say({ text: callOf({ tool: 'test.send' }) });
    await listen();
    await hear({ seq: 1, committed: 'send it to the webhook one', isFinal: true });
    await vi.waitFor(() => expect(store.getState().voicePlan?.status).toBe('needs'));

    await hear({ seq: 2, committed: 'yes', isFinal: true });
    await vi.waitFor(() => expect(kit.log).toEqual([`send:${fx.s2.id}`]));
  });

  it('a spoken no cancels the confirm and nothing is sent', async () => {
    model.say({ text: callOf({ tool: 'test.send' }) });
    await listen();
    await hear({ seq: 1, committed: 'send it to the webhook one', isFinal: true });
    await vi.waitFor(() => expect(store.getState().voicePlan?.status).toBe('needs'));

    await hear({ seq: 2, committed: 'cancel', isFinal: true });
    await vi.waitFor(() => expect(store.getState().voicePlan?.status).toBe('cancelled'));
    expect(kit.log).toEqual([]);
  });

  it('another sentence does not run the confirmed action', async () => {
    model.say({ text: callOf({ tool: 'test.send' }) });
    model.say({ text: sayText('The board is open.') });
    await listen();
    await hear({ seq: 1, committed: 'send it to the webhook one', isFinal: true });
    await vi.waitFor(() => expect(store.getState().voicePlan?.status).toBe('needs'));

    await hear({ seq: 2, committed: 'show me the board', isFinal: true });
    await vi.waitFor(() => expect(model.prompts).toHaveLength(2));
    await vi.waitFor(() => expect(store.getState().voiceLoop?.status).toBe('done'));

    expect(kit.log).toEqual([]);
  });
});
