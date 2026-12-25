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
import { markNoteSeen } from './markNoteSeen';
import { setListeningAway } from './setListeningAway';
import { startListening } from './startListening';
import { stopVoiceWork } from './stopVoiceWork';
import { toggleListening } from './toggleListening';

const LISTEN = 'voice-listen-1';

const WAIT = { timeout: 4000 };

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
      pendingWords: '',
      language: 'en',
      isFinal: false,
      phrase: { id: `voice-phrase-1-${seq}`, startedAtMs: Date.now(), endedAtMs: Date.now() },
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

type AwayParams = {
  readonly pause: () => unknown;
  readonly resume: () => unknown;
};

const stubAway = ({ pause, resume }: AwayParams): void =>
  stubStoryInvoke({
    summarize_session: model.summarize,
    summarize_cancel: null,
    voice_engine_warm: null,
    voice_listen_start: () => ({ listenId: LISTEN }),
    voice_listen_pause: pause,
    voice_listen_resume: resume,
    voice_listen_stop: () => null,
  });

const listen = (): Promise<void> => startListening({ getState: store.getState });

type HoldParams = {
  readonly captureId: string;
  readonly committed: string;
  readonly startedAtMs: number;
};

const hold = ({ captureId, committed, startedAtMs }: HoldParams): Promise<void> => {
  store.getState().voiceListen({ captureId, startedAtMs });
  return hearTranscript({
    transcript: { captureId, committed, pendingWords: '', language: 'en', isFinal: true },
    getState: store.getState,
    loadPorts: () => Promise.resolve(kit.ports),
  });
};

const askToSend = async (): Promise<number> => {
  model.say({ text: callOf({ tool: 'test.send' }) });
  await hear({ seq: 1, committed: 'send it to the webhook one', isFinal: true });
  await vi.waitFor(() => expect(store.getState().voicePlan?.status).toBe('needs'), WAIT);
  const askedAt = store
    .getState()
    .voicePlan?.steps.find((step) => step.status === 'needs')?.askedAt;
  expect(askedAt).toBeTypeOf('number');
  return askedAt ?? 0;
};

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
  it('starts once, leaves the chat closed and shows the mic on', async () => {
    await listen();

    expect(callsTo('voice_listen_start')).toHaveLength(1);
    expect(store.getState().voiceListening).toMatchObject({ listenId: LISTEN, state: 'listening' });
    expect(selectGridTool({ state: store.getState(), kind: 'assistant' })).toBeNull();
  });

  it('says where every phrase goes at each start until that line was seen', async () => {
    localStorage.removeItem(STORAGE_KEYS.voiceListenTold);
    await listen();
    expect(store.getState().voiceListenNote).toEqual({ text: LISTEN_NOTES.sends, isFault: false });
    expect(LISTEN_NOTES.sends).toContain('every phrase it hears goes as text to the AI provider');

    toggleListening({ getState: store.getState });
    await listen();
    expect(store.getState().voiceListenNote?.text).toBe(LISTEN_NOTES.sends);

    markNoteSeen({ text: LISTEN_NOTES.sends });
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

  it('a click off before the engine was asked starts nothing', async () => {
    const starting = listen();
    toggleListening({ getState: store.getState });
    await starting;

    expect(callsTo('voice_listen_start')).toHaveLength(0);
    expect(store.getState().voiceListening).toBeNull();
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
    await vi.waitFor(() => expect(callsTo('voice_listen_start')).toHaveLength(1), WAIT);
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

  it('a meeting that starts being recorded stops it and says why', async () => {
    await listen();
    engineStops({ reason: 'meeting' });

    expect(store.getState().voiceListening).toBeNull();
    expect(store.getState().voiceListenNote).toEqual({
      text: 'Stopped listening. A meeting is being recorded.',
      isFault: false,
    });
  });

  it('a start that answers after a newer start took over closes its own listening', async () => {
    const gate = gateOf();
    const started: string[] = [];
    stubEngine({
      start: async () => {
        const listenId = `voice-listen-${started.length + 1}`;
        started.push(listenId);
        if (started.length === 1) {
          await gate.promise;
        }
        return { listenId };
      },
    });
    const first = listen();
    await vi.waitFor(() => expect(started).toHaveLength(1), WAIT);
    toggleListening({ getState: store.getState });
    const second = listen();
    gate.open();
    await Promise.all([first, second]);

    expect(callsTo('voice_listen_stop')).toEqual([
      { windowLabel: 'main', listenId: 'voice-listen-1' },
    ]);
    expect(store.getState().voiceListening?.listenId).toBe('voice-listen-2');
    expect(store.getState().voiceListening?.state).toBe('listening');
  });

  it('a start that works takes the speech model notice away', async () => {
    store.getState().setVoiceMic({ mic: 'downloading' });
    await listen();

    expect(store.getState().voiceMic).toBe('ready');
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

  it('a slow pause that settles after the return was asked is followed by the resume', async () => {
    const gate = gateOf();
    const order: string[] = [];
    await listen();
    stubAway({
      pause: async () => {
        order.push('pause');
        await gate.promise;
        order.push('paused');
        return null;
      },
      resume: () => {
        order.push('resume');
        return null;
      },
    });

    const away = setListeningAway({ isAway: true, getState: store.getState });
    await vi.waitFor(() => expect(order).toEqual(['pause']), WAIT);
    const back = setListeningAway({ isAway: false, getState: store.getState });
    await Promise.resolve();
    expect(order).toEqual(['pause']);
    gate.open();
    await Promise.all([away, back]);

    expect(order).toEqual(['pause', 'paused', 'resume']);
    expect(store.getState().voiceListening?.isAway).toBe(false);
  });

  it('a slow resume that settles after the leave was asked is followed by the pause', async () => {
    const gate = gateOf();
    const order: string[] = [];
    await listen();
    stubAway({
      pause: () => {
        order.push('pause');
        return null;
      },
      resume: async () => {
        order.push('resume');
        await gate.promise;
        order.push('resumed');
        return null;
      },
    });
    await setListeningAway({ isAway: true, getState: store.getState });

    const back = setListeningAway({ isAway: false, getState: store.getState });
    await vi.waitFor(() => expect(order).toEqual(['pause', 'resume']), WAIT);
    const away = setListeningAway({ isAway: true, getState: store.getState });
    await Promise.resolve();
    expect(order).toEqual(['pause', 'resume']);
    gate.open();
    await Promise.all([back, away]);

    expect(order).toEqual(['pause', 'resume', 'resumed', 'pause']);
    expect(store.getState().voiceListening?.isAway).toBe(true);
  });

  it('a leave and a return asked in the same instant call the engine for neither', async () => {
    await listen();

    await Promise.all([
      setListeningAway({ isAway: true, getState: store.getState }),
      setListeningAway({ isAway: false, getState: store.getState }),
    ]);

    expect(callsTo('voice_listen_pause')).toEqual([]);
    expect(callsTo('voice_listen_resume')).toEqual([]);
  });

  it('a listening that ended while its pause ran gets no more calls, and the next one starts clean', async () => {
    const gate = gateOf();
    const order: string[] = [];
    await listen();
    stubAway({
      pause: async () => {
        order.push('pause');
        await gate.promise;
        return null;
      },
      resume: () => {
        order.push('resume');
        return null;
      },
    });

    const away = setListeningAway({ isAway: true, getState: store.getState });
    await vi.waitFor(() => expect(order).toEqual(['pause']), WAIT);
    const back = setListeningAway({ isAway: false, getState: store.getState });
    store.getState().voiceListenEnd({ note: null });
    gate.open();
    await Promise.all([away, back]);
    expect(order).toEqual(['pause']);

    stubEngine({ start: () => ({ listenId: 'voice-listen-2' }) });
    await listen();
    await setListeningAway({ isAway: true, getState: store.getState });

    expect(callsTo('voice_listen_pause')).toEqual([
      { windowLabel: 'main', listenId: LISTEN },
      { windowLabel: 'main', listenId: 'voice-listen-2' },
    ]);
    expect(callsTo('voice_listen_resume')).toEqual([]);
  });

  it('leaves the mic on when the person came back while it was starting', async () => {
    const gate = gateOf();
    stubEngine({
      start: async () => {
        await gate.promise;
        return { listenId: LISTEN };
      },
    });
    const starting = listen();
    await setListeningAway({ isAway: true, getState: store.getState });
    await setListeningAway({ isAway: false, getState: store.getState });
    gate.open();
    await starting;

    expect(callsTo('voice_listen_pause')).toEqual([]);
    expect(store.getState().voiceListening?.isAway).toBe(false);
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

    await hear({ seq: 1, committed: 'which sessions', pendingWords: 'one two' });
    expect(store.getState().voiceSpoken).toMatchObject([
      { said: 'which sessions', pendingWords: 'one two', isFinal: false },
    ]);

    await hear({ seq: 1, committed: 'which sessions wait on me', isFinal: true });
    await vi.waitFor(() => expect(saidTurns()).toEqual(['which sessions wait on me']), WAIT);

    expect(store.getState().voiceSpoken).toEqual([]);
    expect(model.prompts).toHaveLength(1);
  });

  it('a phrase that gives no words leaves nothing behind', async () => {
    await listen();
    await hear({ seq: 1, committed: 'uh', pendingWords: 'one' });
    await hear({ seq: 1, committed: '', isFinal: true });

    expect(store.getState().voiceSpoken).toEqual([]);
    expect(store.getState().voiceHeard).toBeNull();
    expect(model.prompts).toHaveLength(0);
  });

  it('says so when a phrase could not be turned into words, and keeps listening', async () => {
    await listen();
    await hear({ seq: 1, committed: 'open the', pendingWords: 'one' });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await hear({ seq: 1, isFinal: true, error: 'decoder crashed' });
    expect(warn).toHaveBeenCalledWith('voice phrase transcription failed: decoder crashed');
    warn.mockRestore();

    expect(store.getState().voiceSpoken).toEqual([]);
    expect(store.getState().voiceListenNote).toEqual({
      text: 'I did not catch that. Say it again.',
      isFault: false,
    });
    expect(store.getState().voiceListening).not.toBeNull();
  });

  it('never draws a second bubble for a phrase that already ended', async () => {
    model.say({ text: sayText('Done.') });
    await listen();
    await hear({ seq: 1, committed: 'show the board', isFinal: true });
    await hear({ seq: 1, committed: 'show the', pendingWords: 'one' });
    await hear({ seq: 1, committed: 'show the board', isFinal: true });
    await vi.waitFor(() => expect(saidTurns()).toEqual(['show the board']), WAIT);

    expect(store.getState().voiceSpoken).toEqual([]);
    expect(model.prompts).toHaveLength(1);
  });

  it('drops a phrase of an older listening and a phrase that lands after off', async () => {
    await listen();
    await hear({ seq: 1, captureId: 'voice-listen-0', committed: 'old words', isFinal: true });
    expect(store.getState().voiceSpoken).toEqual([]);

    await hear({ seq: 2, committed: 'half a', pendingWords: 'one' });
    toggleListening({ getState: store.getState });
    expect(store.getState().voiceSpoken).toEqual([]);
    await hear({ seq: 2, committed: 'half a phrase', isFinal: true });

    expect(store.getState().voiceSpoken).toEqual([]);
    expect(model.prompts).toHaveLength(0);
  });

  it('a phrase from before a workspace change does not run and says so', async () => {
    await listen();
    await hear({ seq: 1, committed: 'show', pendingWords: 'one' });
    store.setState({
      currentWorkspaceId: brandId<WorkspaceId>({ value: 'workspace-cascadia' }),
      currentSessionId: null,
    });
    await hear({ seq: 1, committed: 'show the board', isFinal: true });

    await vi.waitFor(
      () =>
        expect(store.getState().voiceListenNote).toEqual({
          text: "You changed workspace, so “show the board” didn't run.",
          isFault: false,
        }),
      WAIT,
    );
    expect(store.getState().voiceSpoken).toEqual([]);
    expect(model.prompts).toHaveLength(0);
    expect(saidTurns()).toEqual([]);
  });

  it('a hold phrase while it listens takes the hold path and keeps listening on', async () => {
    model.say({ text: sayText('Done.') });
    await listen();
    store.getState().voiceListen({ captureId: 'cap-1' });
    await hearTranscript({
      transcript: {
        captureId: 'cap-1',
        committed: 'show the board',
        pendingWords: '',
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
    await vi.waitFor(() => expect(model.prompts).toHaveLength(1), WAIT);
    await hear({ seq: 2, committed: 'of payments-api', isFinal: true });
    await vi.waitFor(() => expect(model.prompts).toHaveLength(2), WAIT);

    expect(asked()[1]).toContain('archive the finished sessions of payments-api');
    gate.open();
    await vi.waitFor(() => expect(store.getState().voiceLoop?.status).toBe('done'), WAIT);
    expect(saidTurns()).toEqual(['archive the finished sessions of payments-api']);
    expect(store.getState().voiceSpoken).toEqual([]);
    expect(store.getState().voiceLoop?.items.map((item) => item.kind)).toEqual(['answer']);
  });

  it('queues the phrase as the next message when something already ran', async () => {
    model.say({ text: callOf({ tool: 'test.hold' }) });
    model.say({ text: sayText('Second answer.') });
    await listen();

    await hear({ seq: 1, committed: 'hold the webhook one', isFinal: true });
    await vi.waitFor(() => expect(kit.log).toEqual([`hold:start:${fx.s2.id}`]), WAIT);
    await hear({ seq: 2, committed: 'then show the board', isFinal: true });
    await hear({ seq: 3, committed: 'and the calendar', isFinal: true });
    await vi.waitFor(
      () =>
        expect(store.getState().voiceSpoken.map((spoken) => spoken.said)).toEqual([
          'then show the board',
          'and the calendar',
        ]),
      WAIT,
    );
    expect(model.prompts).toHaveLength(1);

    kit.release();
    await vi.waitFor(() => expect(store.getState().voiceSpoken).toEqual([]), WAIT);
    await vi.waitFor(() => expect(saidTurns()).toHaveLength(3), WAIT);

    expect(kit.log).toEqual([`hold:start:${fx.s2.id}`, `hold:end:${fx.s2.id}`]);
    expect([...saidTurns()].reverse()).toEqual([
      'hold the webhook one',
      'then show the board',
      'and the calendar',
    ]);
  });

  it('a spoken yes with the verb answers the send that waits', async () => {
    model.say({ text: callOf({ tool: 'test.send' }) });
    await listen();
    await hear({ seq: 1, committed: 'send it to the webhook one', isFinal: true });
    await vi.waitFor(() => expect(store.getState().voicePlan?.status).toBe('needs'), WAIT);

    await hear({ seq: 2, committed: 'yes, send', isFinal: true });
    await vi.waitFor(() => expect(kit.log).toEqual([`send:${fx.s2.id}`]), WAIT);
  });

  it('a bare yes heard by the open microphone leaves a send waiting', async () => {
    model.say({ text: callOf({ tool: 'test.send' }) });
    await listen();
    await hear({ seq: 1, committed: 'send it to the webhook one', isFinal: true });
    await vi.waitFor(() => expect(store.getState().voicePlan?.status).toBe('needs'), WAIT);

    await hear({ seq: 2, committed: 'yes', isFinal: true });
    await vi.waitFor(
      () => expect(store.getState().voiceConfirmWait?.refusedWord).toBe('yes'),
      WAIT,
    );
    expect(kit.log).toEqual([]);
    expect(store.getState().voicePlan?.status).toBe('needs');

    await hear({ seq: 3, committed: 'send', isFinal: true });
    await vi.waitFor(() => expect(kit.log).toEqual([`send:${fx.s2.id}`]), WAIT);
  });

  it('a word that lost its start under the reply voice confirms nothing', async () => {
    model.say({ text: callOf({ tool: 'test.send' }) });
    await listen();
    await hear({ seq: 1, committed: 'send it to the webhook one', isFinal: true });
    await vi.waitFor(() => expect(store.getState().voicePlan?.status).toBe('needs'), WAIT);

    await hear({ seq: 2, committed: 'send', isFinal: true, isOverReply: true });
    await vi.waitFor(() => expect(store.getState().voiceConfirmWait?.isCutOff).toBe(true), WAIT);
    store.getState().voiceListen({ captureId: 'cap-1' });
    await hearTranscript({
      transcript: {
        captureId: 'cap-1',
        committed: 'yes',
        pendingWords: '',
        language: 'en',
        isFinal: true,
        isOverReply: true,
      },
      getState: store.getState,
      loadPorts: () => Promise.resolve(kit.ports),
    });

    expect(kit.log).toEqual([]);
    expect(store.getState().voicePlan?.status).toBe('needs');
  });

  it('a yes said while holding the key still confirms the send', async () => {
    model.say({ text: callOf({ tool: 'test.send' }) });
    await listen();
    await hear({ seq: 1, committed: 'send it to the webhook one', isFinal: true });
    await vi.waitFor(() => expect(store.getState().voicePlan?.status).toBe('needs'), WAIT);

    store.getState().voiceListen({ captureId: 'cap-1' });
    await hearTranscript({
      transcript: {
        captureId: 'cap-1',
        committed: 'yes',
        pendingWords: '',
        language: 'en',
        isFinal: true,
      },
      getState: store.getState,
      loadPorts: () => Promise.resolve(kit.ports),
    });

    expect(kit.log).toEqual([`send:${fx.s2.id}`]);
  });

  it('a word that started before the question showed does not confirm it', async () => {
    model.say({ text: callOf({ tool: 'test.send' }) });
    model.say({ text: sayText('Nothing was sent.') });
    await listen();
    await hear({ seq: 1, committed: 'send it to the webhook one', isFinal: true });
    await vi.waitFor(() => expect(store.getState().voicePlan?.status).toBe('needs'), WAIT);
    const askedAt = store
      .getState()
      .voicePlan?.steps.find((step) => step.status === 'needs')?.askedAt;
    expect(askedAt).toBeTypeOf('number');

    await hear({
      seq: 2,
      committed: 'send',
      isFinal: true,
      phrase: {
        id: 'voice-phrase-1-2',
        startedAtMs: (askedAt ?? 0) - 1,
        endedAtMs: (askedAt ?? 0) + 400,
      },
    });
    await vi.waitFor(() => expect(model.prompts).toHaveLength(2), WAIT);
    await vi.waitFor(() => expect(store.getState().voiceLoop?.status).toBe('done'), WAIT);

    expect(kit.log).toEqual([]);
  });

  it('a word that began 100 ms after the question showed confirms it', async () => {
    model.say({ text: callOf({ tool: 'test.send' }) });
    await listen();
    await hear({ seq: 1, committed: 'send it to the webhook one', isFinal: true });
    await vi.waitFor(() => expect(store.getState().voicePlan?.status).toBe('needs'), WAIT);
    const askedAt = store
      .getState()
      .voicePlan?.steps.find((step) => step.status === 'needs')?.askedAt;

    await hear({
      seq: 2,
      committed: 'send',
      isFinal: true,
      phrase: {
        id: 'voice-phrase-1-2',
        startedAtMs: (askedAt ?? 0) + 100,
        endedAtMs: (askedAt ?? 0) + 600,
      },
    });

    await vi.waitFor(() => expect(kit.log).toEqual([`send:${fx.s2.id}`]), WAIT);
  });

  it('a word that began 100 ms before the question showed does not confirm it', async () => {
    model.say({ text: callOf({ tool: 'test.send' }) });
    model.say({ text: sayText('Nothing was sent.') });
    await listen();
    await hear({ seq: 1, committed: 'send it to the webhook one', isFinal: true });
    await vi.waitFor(() => expect(store.getState().voicePlan?.status).toBe('needs'), WAIT);
    const askedAt = store
      .getState()
      .voicePlan?.steps.find((step) => step.status === 'needs')?.askedAt;

    await hear({
      seq: 2,
      committed: 'send',
      isFinal: true,
      phrase: {
        id: 'voice-phrase-1-2',
        startedAtMs: (askedAt ?? 0) - 100,
        endedAtMs: (askedAt ?? 0) + 400,
      },
    });
    await vi.waitFor(() => expect(model.prompts).toHaveLength(2), WAIT);
    await vi.waitFor(() => expect(store.getState().voiceLoop?.status).toBe('done'), WAIT);

    expect(kit.log).toEqual([]);
  });

  it.each(['send', 'yes'])(
    'a hold begun before the question showed does not confirm it with "%s", and the question stays',
    async (committed) => {
      await listen();
      const askedAt = await askToSend();
      const planId = store.getState().voicePlan?.id;

      await hold({ captureId: 'cap-1', committed, startedAtMs: askedAt - 1 });

      expect(kit.log).toEqual([]);
      expect(store.getState().voicePlan).toMatchObject({ id: planId, status: 'needs' });
      expect(store.getState().voiceConfirmWait).toMatchObject({ planId, refusedWord: null });

      await hold({ captureId: 'cap-2', committed, startedAtMs: askedAt + 100 });
      expect(kit.log).toEqual([`send:${fx.s2.id}`]);
    },
  );

  it('a cancel in a hold begun before the question showed still cancels it', async () => {
    await listen();
    const askedAt = await askToSend();

    await hold({ captureId: 'cap-1', committed: 'cancel', startedAtMs: askedAt - 1 });

    expect(kit.log).toEqual([]);
    expect(store.getState().voicePlan?.status).toBe('cancelled');
  });

  it('a phrase keeps the workspace of its first words, also when that was none', async () => {
    await listen();
    const spoken = {
      id: 'voice-phrase-1-9',
      said: 'show',
      pendingWords: 'one',
      language: 'en',
      workspaceId: null,
      isFinal: false,
      startedAtMs: 0,
      workingHeardId: null,
    };
    store.getState().voiceSpokenHear({ spoken });
    store.getState().voiceSpokenHear({
      spoken: { ...spoken, said: 'show the board', workspaceId: fx.s2.workspaceId },
    });

    expect(store.getState().voiceSpoken).toMatchObject([
      { said: 'show the board', workspaceId: null },
    ]);
  });

  it('turning listening off keeps a finished phrase, and Stop drops it', async () => {
    model.say({ text: callOf({ tool: 'test.hold' }) });
    await listen();
    await hear({ seq: 1, committed: 'hold the webhook one', isFinal: true });
    await vi.waitFor(() => expect(kit.log).toEqual([`hold:start:${fx.s2.id}`]), WAIT);
    await hear({ seq: 2, committed: 'then show the board', isFinal: true });
    await hear({ seq: 3, committed: 'and the', pendingWords: 'one' });

    toggleListening({ getState: store.getState });
    expect(store.getState().voiceSpoken.map((spoken) => spoken.said)).toEqual([
      'then show the board',
    ]);

    stopVoiceWork({ getState: store.getState });
    expect(store.getState().voiceSpoken).toEqual([]);
    kit.release();
    await vi.waitFor(() => expect(store.getState().voiceLoop?.status).not.toBe('acting'), WAIT);

    expect(model.prompts).toHaveLength(1);
    expect(saidTurns()).toEqual(['hold the webhook one']);
  });

  it('a spoken no cancels the confirm and nothing is sent', async () => {
    model.say({ text: callOf({ tool: 'test.send' }) });
    await listen();
    await hear({ seq: 1, committed: 'send it to the webhook one', isFinal: true });
    await vi.waitFor(() => expect(store.getState().voicePlan?.status).toBe('needs'), WAIT);

    await hear({ seq: 2, committed: 'cancel', isFinal: true });
    await vi.waitFor(() => expect(store.getState().voicePlan?.status).toBe('cancelled'), WAIT);
    expect(kit.log).toEqual([]);
  });

  it('another sentence does not run the confirmed action', async () => {
    model.say({ text: callOf({ tool: 'test.send' }) });
    model.say({ text: sayText('The board is open.') });
    await listen();
    await hear({ seq: 1, committed: 'send it to the webhook one', isFinal: true });
    await vi.waitFor(() => expect(store.getState().voicePlan?.status).toBe('needs'), WAIT);

    await hear({ seq: 2, committed: 'show me the board', isFinal: true });
    await vi.waitFor(() => expect(model.prompts).toHaveLength(2), WAIT);
    await vi.waitFor(() => expect(store.getState().voiceLoop?.status).toBe('done'), WAIT);

    expect(kit.log).toEqual([]);
  });
});
