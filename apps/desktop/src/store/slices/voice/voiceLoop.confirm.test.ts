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

type CallParams = {
  readonly tool: string;
  readonly isFinal?: boolean;
};

let store: StoryStore;
let kit: ReturnType<typeof voiceTestKit>;
let model: ReturnType<typeof scriptedVoiceModel>;
let fx: ReturnType<typeof northwindFixture>;

const spoken = { sessionId: { spoken: 'the webhook one' } };

const calls = ({ tool, isFinal = false }: CallParams): string =>
  JSON.stringify({ calls: [{ tool, args: spoken }], ...(isFinal ? { final: true } : {}) });

const twoCalls = (first: string, second: string): string =>
  JSON.stringify({
    calls: [
      { tool: first, args: spoken },
      { tool: second, args: spoken },
    ],
  });

const sayText = (text: string): string =>
  JSON.stringify({ calls: [{ tool: 'say', args: { text } }] });

const say = (text: string) =>
  store.getState().submitUtterance({ text, language: 'en', source: 'typed', ports: kit.ports });

const loop = () => store.getState().voiceLoop;

const plan = () => store.getState().voicePlan;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  model = scriptedVoiceModel();
  stubStoryInvoke({ summarize_session: model.summarize, summarize_cancel: null });
  fx = northwindFixture();
  store.setState(fx.state);
  kit = voiceTestKit({
    store,
    names: { 'the webhook one': fx.s2.id },
    extra: [VOICE_CONFIRM],
  });
});

describe('the tool loop and the confirm gate', () => {
  it('pauses on a confirm step and resumes the loop from the paused round on yes', async () => {
    model.say({ text: calls({ tool: 'test.send' }) });
    model.say({ text: sayText('Sent.') });

    await say('send it to the webhook one');

    expect(plan()?.steps[0]?.status).toBe('needs');
    expect(store.getState().voiceConfirmWait).not.toBeNull();
    expect(loop()?.status).toBe('acting');
    expect(kit.log).toEqual([]);
    expect(model.prompts).toHaveLength(1);

    await store.getState().confirmStep({ planId: plan()?.id ?? '', stepIndex: 0 });

    expect(kit.log).toEqual([`send:${fx.s2.id}`]);
    expect(model.prompts).toHaveLength(2);
    expect(model.prompts[1]?.userMessage).toContain('Done: ');
    expect(loop()?.status).toBe('done');
    expect(loop()?.items.map((item) => item.kind)).toEqual(['action', 'answer', 'end']);
  });

  it('ends the phrase on Cancel and never asks the model again', async () => {
    model.say({ text: calls({ tool: 'test.send' }) });

    await say('send it to the webhook one');
    await store.getState().cancelPlan({ planId: plan()?.id ?? '' });

    expect(kit.log).toEqual([]);
    expect(loop()?.status).toBe('stopped');
    expect(loop()?.items.at(-1)).toEqual({ kind: 'end', text: 'Cancelled.' });
    expect(model.prompts).toHaveLength(1);
    expect(plan()?.status).toBe('cancelled');
  });

  it('ends the phrase when the loop is cancelled while a confirm waits', async () => {
    model.say({ text: calls({ tool: 'test.send' }) });

    await say('send it to the webhook one');
    await store.getState().cancelVoiceLoop();

    expect(loop()?.status).toBe('stopped');
    expect(plan()?.status).toBe('cancelled');
    expect(kit.log).toEqual([]);
    expect(store.getState().voiceConfirmWait).toBeNull();
  });

  it('does not run a step twice when a failed step is retried', async () => {
    kit.failNext({ times: 1 });
    model.say({ text: twoCalls('test.mark', 'test.flaky') });
    model.say({ text: sayText('One step failed.') });

    await say('mark the webhook one and flake it');

    expect(kit.log).toEqual([`mark:${fx.s2.id}`, `flaky:${fx.s2.id}`]);
    expect(model.prompts).toHaveLength(2);
    expect(loop()?.status).toBe('failed');

    await store.getState().retryStep({ planId: plan()?.id ?? '', stepIndex: 1 });

    expect(kit.log).toEqual([`mark:${fx.s2.id}`, `flaky:${fx.s2.id}`, `flaky:${fx.s2.id}`]);
    expect(plan()?.steps.map((step) => step.status)).toEqual(['done', 'done']);
    expect(model.prompts).toHaveLength(2);
  });

  it('keeps the confirm wait while a newer phrase that is only a yes arrives', async () => {
    model.say({ text: calls({ tool: 'test.send', isFinal: true }) });

    await say('send it to the webhook one');
    await vi.waitFor(() => expect(plan()?.steps[0]?.status).toBe('needs'));
    await say('yes');

    expect(kit.log).toEqual([`send:${fx.s2.id}`]);
    expect(loop()?.status).toBe('done');
    expect(model.prompts).toHaveLength(1);
  });

  it('drops a stale loop that wakes after the cancel of an older plan', async () => {
    let open: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      open = resolve;
    });
    model.say({ text: calls({ tool: 'test.send', isFinal: true }) });
    await say('send it to the webhook one');
    await vi.waitFor(() => expect(plan()?.steps[0]?.status).toBe('needs'));
    const original = store.getState().cancelPlan;
    store.setState({
      cancelPlan: async (params) => {
        await gate;
        await original(params);
      },
    });
    model.say({ text: calls({ tool: 'test.mark', isFinal: true }) });
    model.say({ text: sayText('Newer answer.') });

    const first = say('mark the webhook one');
    await vi.waitFor(() => expect(model.prompts).toHaveLength(2));
    await say('what is on the board');
    open();
    await first;

    expect(loop()?.said).toBe('what is on the board');
    expect(kit.log).toEqual([]);
    expect(plan()?.steps.some((step) => step.commandId === 'test.mark')).toBe(false);
  });

  it('closes the turn of a paused step when a newer phrase starts its own steps', async () => {
    model.say({ text: calls({ tool: 'test.send' }) });
    await say('send it to the webhook one');
    const pausedId = plan()?.id ?? '';
    expect(store.getState().voiceTurns[pausedId]?.status).toBe('running');
    model.say({ text: calls({ tool: 'test.mark' }) });

    await say('mark the webhook one instead');

    expect(plan()?.id).not.toBe(pausedId);
    expect(store.getState().voiceTurns[pausedId]).toMatchObject({
      status: 'cancelled',
      steps: [{ status: 'skipped' }],
    });
    expect(kit.log).toEqual([`mark:${fx.s2.id}`]);
  });

  it('still runs a paused step on yes after a newer phrase answered in between', async () => {
    model.say({ text: calls({ tool: 'test.send', isFinal: true }) });
    model.say({ text: sayText('Three sessions are open.') });

    await say('send it to the webhook one');
    await vi.waitFor(() => expect(plan()?.steps[0]?.status).toBe('needs'));
    await say('how many sessions are running');
    await store.getState().confirmStep({ planId: plan()?.id ?? '', stepIndex: 0 });

    expect(kit.log).toEqual([`send:${fx.s2.id}`]);
    expect(plan()?.steps[0]?.status).toBe('done');
  });
});
