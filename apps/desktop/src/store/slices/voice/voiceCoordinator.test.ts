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
import { aSession, anAgent } from '@goodboy/types/testing';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import type { VoicePorts } from '../../../features/commands/voicePorts';
import type { ProviderDisplayInfo } from '../../../features/providers/providers';
import { NOT_UNDERSTOOD } from '../../../features/voice/historyOutcomeOf';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../storyHarness';

const A = aSession({ goal: 'Fix the rounding drift in the settlement export' });
const B = aSession({ goal: 'Retry webhooks without double credit' });
const SECRET_BODY = 'Robin Hale pasted the payments-api signing secret here';

type AuxArgs = {
  readonly providerId: string;
  readonly systemPrompt: string;
  readonly userMessage: string;
};

type AuxCall = {
  readonly args: AuxArgs;
};

type Reply = {
  readonly text?: string;
  readonly exitCode?: number;
  readonly stderr?: string;
  readonly gate?: Promise<void>;
};

type Gate = {
  readonly promise: Promise<void>;
  readonly open: () => void;
};

type ProviderParams = {
  readonly id: ProviderId;
};

type PlanParams = {
  readonly command: string;
  readonly spoken: string;
};

type SayParams = {
  readonly text: string;
  readonly ports?: VoicePorts;
};

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;
let kit: ReturnType<typeof voiceTestKit>;
let replies: Array<Reply>;
let prompts: Array<AuxArgs>;

const gateOf = (): Gate => {
  let open: () => void = () => undefined;
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { promise, open };
};

const summarize = async ({ args }: AuxCall) => {
  prompts.push(args);
  const reply = replies.shift() ?? { text: '{"steps":[],"notUnderstood":true}' };
  if (reply.gate !== undefined) {
    await reply.gate;
  }
  const text = reply.text ?? '';
  return {
    stdout:
      args.providerId === 'anthropic' ? JSON.stringify({ result: text, subtype: 'success' }) : text,
    stderr: reply.stderr ?? '',
    exitCode: reply.exitCode ?? 0,
  };
};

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

const planText = ({ command, spoken }: PlanParams): string =>
  JSON.stringify({ steps: [{ command, args: { sessionId: { spoken } } }] });

const say = ({ text, ports = kit.ports }: SayParams) =>
  store.getState().submitUtterance({ text, language: 'en', source: 'typed', ports });

const heard = () => store.getState().voiceHeard;

const auxCalls = () =>
  storySpies.tauriInvoke.mock.calls.filter(([command]) => command === 'summarize_session');

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  replies = [];
  prompts = [];
  stubStoryInvoke({ summarize_session: summarize, summarize_cancel: null });
  store.setState({ sessions: [A, B], currentSessionId: A.id });
  kit = voiceTestKit({ store, names: { 'the webhook one': B.id, 'the rounding one': A.id } });
});

const confirmGuess = async (): Promise<void> => {
  const plan = store.getState().voicePlan;
  const step = plan?.steps.find((candidate) => candidate.pending?.kind === 'confirm');
  if (plan == null || step === undefined) {
    return;
  }
  await store.getState().confirmStep({ planId: plan.id, stepIndex: step.index });
};

describe('the coordinator lane', () => {
  it('asks the model only when the fast lane has no plan, and runs its plan on the named session', async () => {
    replies.push({ text: planText({ command: 'test.mark', spoken: 'the webhook one' }) });

    await expect(say({ text: 'please mark the webhook one' })).resolves.toBe('planned');

    expect(kit.log).toEqual([]);
    expect(store.getState().voicePlan?.steps[0]?.pending).toMatchObject({ text: 'Run this?' });
    await confirmGuess();
    expect(kit.log).toEqual([`mark:${B.id}`]);
    expect(auxCalls()).toHaveLength(1);
    expect(store.getState().voicePlan?.status).toBe('done');
  });

  it('never calls the model when the fast lane already has a plan', async () => {
    const ports: VoicePorts = {
      ...kit.ports,
      understand: async () => [
        { commandId: 'test.mark', args: { sessionId: { spoken: 'the rounding one' } } },
      ],
    };

    await say({ text: 'mark the rounding one', ports });

    expect(kit.log).toEqual([`mark:${A.id}`]);
    expect(auxCalls()).toHaveLength(0);
  });

  it('shows Working while the model thinks', async () => {
    const gate = gateOf();
    replies.push({ gate: gate.promise, text: planText({ command: 'test.mark', spoken: 'this' }) });

    const pending = say({ text: 'mark the one on screen' });
    await vi.waitFor(() => expect(prompts).toHaveLength(1));
    expect(heard()?.verdict).toBe('working');
    gate.open();
    await pending;
    await confirmGuess();

    expect(heard()?.verdict).toBe('planned');
    expect(kit.log).toEqual([`mark:${A.id}`]);
  });

  it('drops the late answer of an older phrase and keeps only the latest', async () => {
    const gate = gateOf();
    replies.push({
      gate: gate.promise,
      text: planText({ command: 'test.mark', spoken: 'the rounding one' }),
    });
    replies.push({ text: planText({ command: 'test.mark', spoken: 'the webhook one' }) });

    const older = say({ text: 'mark the rounding one somehow' });
    await vi.waitFor(() => expect(prompts).toHaveLength(1));
    await say({ text: 'no, mark the webhook one somehow' });
    gate.open();
    await expect(older).resolves.toBe('empty');
    await confirmGuess();

    expect(kit.log).toEqual([`mark:${B.id}`]);
    expect(heard()?.said).toBe('no, mark the webhook one somehow');
  });

  it('retries once with the reason and then runs the corrected plan', async () => {
    replies.push({ text: planText({ command: 'session.nuke', spoken: 'the webhook one' }) });
    replies.push({ text: planText({ command: 'test.mark', spoken: 'the webhook one' }) });

    await say({ text: 'mark the webhook one again' });
    await confirmGuess();

    expect(prompts).toHaveLength(2);
    expect(prompts[1]?.userMessage).toContain('session.nuke is not in the catalog');
    expect(kit.log).toEqual([`mark:${B.id}`]);
  });

  it('says it did not understand after a second invalid answer and runs nothing', async () => {
    const invented = JSON.stringify({
      steps: [{ command: 'test.mark', args: { sessionId: { spoken: crypto.randomUUID() } } }],
    });
    replies.push({ text: invented }, { text: invented });

    await expect(say({ text: 'mark that session by its id' })).resolves.toBe('notUnderstood');

    expect(prompts).toHaveLength(2);
    expect(kit.log).toEqual([]);
    expect(heard()?.verdict).toBe('notUnderstood');
    expect(store.getState().voiceHistory[0]).toMatchObject({
      said: 'mark that session by its id',
      outcome: NOT_UNDERSTOOD,
      status: 'failed',
    });
  });

  it('shows the question when the model cannot tell which command is meant', async () => {
    replies.push({ text: JSON.stringify({ steps: [], clarify: 'Mark it or send it?' }) });

    await say({ text: 'do the thing with the webhook one' });

    expect(heard()).toMatchObject({ verdict: 'notUnderstood', question: 'Mark it or send it?' });
    expect(kit.log).toEqual([]);
  });

  it('shows why when the model fails, keeps the old state, and works on retry', async () => {
    replies.push({ exitCode: 1, stderr: 'You have hit your usage limit' });

    await say({ text: 'mark the webhook one please' });

    expect(heard()?.verdict).toBe('failed');
    expect(heard()?.error).toContain('usage limit');
    expect(store.getState().voicePlan).toBeNull();
    expect(kit.log).toEqual([]);

    store.setState({ providerCooldowns: {} });
    replies.push({ text: planText({ command: 'test.mark', spoken: 'the webhook one' }) });
    await say({ text: 'mark the webhook one please' });
    await confirmGuess();

    expect(heard()?.verdict).toBe('planned');
    expect(kit.log).toEqual([`mark:${B.id}`]);
  });

  it('keeps the words on the chosen provider when it fails, never trying another one', async () => {
    store.setState({ providers: [providerOf({ id: 'anthropic' }), providerOf({ id: 'codex' })] });
    replies.push({ exitCode: 1, stderr: 'You have hit your usage limit' });
    replies.push({ text: planText({ command: 'test.mark', spoken: 'the webhook one' }) });

    await say({ text: 'mark the webhook one please' });

    expect(heard()?.verdict).toBe('failed');
    expect(prompts.map((prompt) => prompt.providerId)).toEqual(['anthropic']);
    expect(kit.log).toEqual([]);
  });

  it('asks before a confirm step from the model, and the spoken yes runs it without the model', async () => {
    const ports: VoicePorts = { ...kit.ports, commands: [...commandMap, ...kit.ports.commands] };
    replies.push({ text: planText({ command: 'test.send', spoken: 'the webhook one' }) });

    await say({ text: 'send it to the webhook one', ports });

    expect(store.getState().voicePlan?.status).toBe('needs');
    expect(kit.log).toEqual([]);

    await say({ text: 'yes', ports });

    expect(kit.log).toEqual([`send:${B.id}`]);
    expect(auxCalls()).toHaveLength(1);
  });
});

describe('what the model sees', () => {
  it('gets the words, the language, the catalog and titles on screen, never ids or message bodies', async () => {
    const agent = anAgent({ sessionId: B.id, name: 'reviewer', outputSummary: SECRET_BODY });
    store.setState({ currentSessionId: B.id, sessionPhaseRuns: { [B.id]: [agent] } });
    replies.push({ text: planText({ command: 'test.mark', spoken: 'this' }) });

    await say({ text: 'mark this' });

    const prompt = `${prompts[0]?.systemPrompt ?? ''}\n${prompts[0]?.userMessage ?? ''}`;
    expect(prompt).toContain('Sentence: "mark this"');
    expect(prompt).toContain('Language: en');
    expect(prompt).toContain('- test.mark(sessionId: session object)');
    expect(prompt).toContain(B.goal);
    expect(prompt).toContain('reviewer');
    expect(prompt).not.toContain(SECRET_BODY);
    expect(prompt).not.toContain(A.id);
    expect(prompt).not.toContain(B.id);
    expect(prompt).not.toContain(agent.id);
  });
});
