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

import { noticeCardOf } from '../../../features/voice/noticeCardOf';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import { VOICE_CANCEL } from '../../../features/commands/map/voiceCancel';
import { VOICE_CONFIRM } from '../../../features/commands/map/voiceConfirm';
import { commandFromStoreWrite } from '../../../features/commands/wrap/commandFromStoreWrite';
import { CONFIRM_EXPIRED } from '../../../features/voice/confirmExpired';
import { CONFIRM_IDLE_MS } from '../../../features/voice/confirmIdleMs';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../storyHarness';
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';

const A = aSession({ goal: 'Refund the duplicate payout' });
const B = aSession({ goal: 'Retry the webhook in payments-api' });

type SessionArgs = {
  readonly sessionId: SessionId;
};

type SayParams = {
  readonly text: string;
};

let store: StoryStore;
let kit: ReturnType<typeof voiceTestKit>;

const softAsk = commandFromStoreWrite<SessionArgs>({
  command: {
    id: 'test.softAsk',
    phrases: { it: ['prova'], en: ['test'] },
    area: 'test',
    page: 'anywhere',
    args: { sessionId: { kind: 'session' } },
    effect: 'write',
    risk: 'act',
    undo: 'none',
    pre: () => null,
    confirmNow: () => ({ text: 'Agents are running. Stop them first?', verb: 'Stop and run' }),
    describe: ({ args }) => `Run ${args.sessionId}`,
    run: async ({ args }) => {
      kit.log.push(`soft:${args.sessionId}`);
      return { isOk: true, touched: [] };
    },
  },
});

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({ sessions: [A, B], currentSessionId: A.id });
  kit = voiceTestKit({ store, extra: [VOICE_CONFIRM, VOICE_CANCEL, softAsk] });
});

afterEach(() => {
  vi.useRealTimers();
});

const planOf = () => store.getState().voicePlan;

const say = async ({ text }: SayParams) =>
  store.getState().submitUtterance({ text, language: null, source: 'typed', ports: kit.ports });

const startSend = async () =>
  store.getState().startPlan({
    utterance: 'send',
    ports: kit.ports,
    steps: [{ commandId: 'test.send', args: { sessionId: B.id } }],
  });

describe('an irreversible step takes only a clear yes or the verb on its button', () => {
  it('ties a yes to the turn it let through, and a newer phrase to nothing', async () => {
    await startSend();
    const asked = planOf()?.id;

    await say({ text: 'yes' });
    expect(store.getState().voiceHeard?.answersTurnId).toBe(asked);

    await startSend();
    await say({ text: 'cancel' });
    expect(store.getState().voiceHeard?.answersTurnId).toBeUndefined();
  });

  it.each(['vai', 'ok vai', 'fallo', 'do it', 'sure', 'go ahead'])(
    '"%s" leaves the send waiting and says which words confirm it',
    async (word) => {
      await startSend();

      const verdict = await say({ text: word });

      expect(verdict).toBe('notUnderstood');
      expect(kit.log).toEqual([]);
      expect(planOf()?.steps[0]?.status).toBe('needs');
      expect(store.getState().voiceConfirmWait?.refusedWord).toBe(word);
    },
  );

  it.each([
    'sì',
    'yes',
    'ja',
    'oui',
    'si',
    'sí',
    'vale',
    'ok',
    'OK.',
    'conferma',
    'confirm',
    'sì, conferma',
    'send',
    'invia',
    'mandalo',
  ])('"%s" confirms the send', async (word) => {
    await startSend();

    await say({ text: word });

    expect(kit.log).toEqual([`send:${B.id}`]);
    expect(planOf()?.status).toBe('done');
    expect(store.getState().voiceConfirmWait).toBeNull();
  });

  it('a loose word still confirms a step that is not irreversible', async () => {
    await store.getState().startPlan({
      utterance: 'run',
      ports: kit.ports,
      steps: [{ commandId: 'test.softAsk', args: { sessionId: B.id } }],
    });

    await say({ text: 'vai' });

    expect(kit.log).toEqual([`soft:${B.id}`]);
  });

  it('a strict yes after a loose word runs the send once', async () => {
    await startSend();
    await say({ text: 'vai' });

    await say({ text: 'sì' });

    expect(kit.log).toEqual([`send:${B.id}`]);
  });
});

describe('a phrase typed while macOS blocks the microphone', () => {
  it('puts the line about the microphone away, so its answer can show', async () => {
    store.getState().setVoiceMic({ mic: 'blocked' });

    await say({ text: 'yes' });

    const { voiceMic, voiceListenNote, voiceNoticeDismissedKey } = store.getState();
    expect(voiceMic).toBe('blocked');
    expect(
      noticeCardOf({
        mic: voiceMic,
        note: voiceListenNote,
        dismissedKey: voiceNoticeDismissedKey,
      }),
    ).toBeNull();
  });
});

describe('a phrase whose start was lost under the reply voice', () => {
  const hearCut = async ({ text }: SayParams) =>
    store.getState().submitUtterance({
      text,
      language: null,
      source: 'voice',
      isOverReply: true,
      ports: kit.ports,
    });

  it.each(['send', 'yes', 'conferma'])(
    '"%s" leaves the send waiting and says why',
    async (word) => {
      await startSend();

      const verdict = await hearCut({ text: word });

      expect(verdict).toBe('notUnderstood');
      expect(kit.log).toEqual([]);
      expect(planOf()?.steps[0]?.status).toBe('needs');
      expect(store.getState().voiceConfirmWait).toMatchObject({
        refusedWord: word,
        isCutOff: true,
      });
    },
  );

  it('confirms once the word is said again after the voice stopped', async () => {
    await startSend();
    await hearCut({ text: 'send' });

    await say({ text: 'send' });

    expect(kit.log).toEqual([`send:${B.id}`]);
  });

  it('does not confirm a softer step either, and still cancels one', async () => {
    await store.getState().startPlan({
      utterance: 'run',
      ports: kit.ports,
      steps: [{ commandId: 'test.softAsk', args: { sessionId: B.id } }],
    });

    await hearCut({ text: 'vai' });
    expect(kit.log).toEqual([]);
    await hearCut({ text: 'cancel' });

    expect(planOf()?.status).toBe('cancelled');
  });
});

describe('an open microphone asks for the word of the step', () => {
  const hearOpen = async ({ text }: SayParams) =>
    store.getState().submitUtterance({
      text,
      language: null,
      source: 'voice',
      isOpenMic: true,
      ports: kit.ports,
    });

  it.each(['sì', 'yes', 'ja', 'oui', 'vale', 'ok', 'conferma', 'confirm', 'sì, conferma'])(
    '"%s" heard by the open microphone leaves the send waiting',
    async (word) => {
      await startSend();

      const verdict = await hearOpen({ text: word });

      expect(verdict).toBe('notUnderstood');
      expect(kit.log).toEqual([]);
      expect(planOf()?.steps[0]?.status).toBe('needs');
      expect(store.getState().voiceConfirmWait?.refusedWord).not.toBeNull();
    },
  );

  it.each([
    ['ja', 'ja'],
    ['vale', 'vale'],
    ['Oui.', 'Oui'],
    ['sì', 'sì'],
    ['C', 'yes'],
  ])('the line about a refused "%s" quotes "%s"', async (word, quoted) => {
    await startSend();

    await hearOpen({ text: word });

    expect(store.getState().voiceConfirmWait?.refusedWord).toBe(quoted);
  });

  it.each(['send', 'invia', 'mandalo', 'sì, invia', 'yes, send'])(
    '"%s" heard by the open microphone confirms the send',
    async (word) => {
      await startSend();

      await hearOpen({ text: word });

      expect(kit.log).toEqual([`send:${B.id}`]);
      expect(planOf()?.status).toBe('done');
    },
  );

  it('a bare yes heard by the open microphone confirms a step that is not irreversible', async () => {
    await store.getState().startPlan({
      utterance: 'run',
      ports: kit.ports,
      steps: [{ commandId: 'test.softAsk', args: { sessionId: B.id } }],
    });

    await hearOpen({ text: 'yes' });

    expect(kit.log).toEqual([`soft:${B.id}`]);
  });

  it('a bare yes that is typed still confirms the send', async () => {
    await startSend();

    await say({ text: 'yes' });

    expect(kit.log).toEqual([`send:${B.id}`]);
  });
});

describe('a confirm card expires after two idle minutes', () => {
  it('a yes after two minutes does not send and the plan says it expired', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    await startSend();
    vi.setSystemTime(Date.now() + CONFIRM_IDLE_MS + 1);

    const verdict = await say({ text: 'sì' });

    expect(verdict).toBe('notUnderstood');
    expect(kit.log).toEqual([]);
    expect(planOf()?.status).toBe('cancelled');
    expect(planOf()?.steps[0]?.reason).toBe(CONFIRM_EXPIRED);
    expect(voiceTurnListOf({ state: store.getState() })[0]?.outcome).toContain(
      CONFIRM_EXPIRED.slice(1, 20),
    );
  });

  it('a click on the button after two minutes does not send', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const planId = await startSend();
    vi.setSystemTime(Date.now() + CONFIRM_IDLE_MS);

    await store.getState().confirmStep({ planId, stepIndex: 0 });

    expect(kit.log).toEqual([]);
    expect(planOf()?.steps[0]?.reason).toBe(CONFIRM_EXPIRED);
  });

  it('the card timer expires only its own step, and not before its time', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const planId = await startSend();

    expect(await store.getState().expireConfirm({ planId, stepIndex: 0 })).toBe(false);
    vi.setSystemTime(Date.now() + CONFIRM_IDLE_MS);
    expect(await store.getState().expireConfirm({ planId: 'other', stepIndex: 0 })).toBe(false);
    expect(planOf()?.status).toBe('needs');

    expect(await store.getState().expireConfirm({ planId, stepIndex: 0 })).toBe(true);
    expect(planOf()?.status).toBe('cancelled');
  });

  it('a retry after an expiry asks again with a fresh two minutes', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const planId = await startSend();
    vi.setSystemTime(Date.now() + CONFIRM_IDLE_MS);
    await store.getState().expireConfirm({ planId, stepIndex: 0 });

    const again = await startSend();
    await store.getState().confirmStep({ planId: again, stepIndex: 0 });

    expect(kit.log).toEqual([`send:${B.id}`]);
  });
});
