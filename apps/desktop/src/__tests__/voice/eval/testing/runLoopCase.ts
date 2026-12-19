import { seedUnderstand } from '../../../../features/voice/seedUnderstand';
import { resolveSpokenArgs } from '../../../../features/commands/resolve/resolveSpokenArgs';
import type { AnyVoiceCommand } from '../../../../features/commands/voiceCommand';
import type { VoicePorts } from '../../../../features/commands/voicePorts';
import { stubStoryInvoke, voiceTestKit, type StoryStore } from '../../../../store/storyHarness';
import type { EvalModel, LoopObserved, RoundTiming } from '../loopEvalTypes';
import { failureReasonsOf } from '../failureReasonsOf';
import { observedOutcomeOf } from '../observedOutcomeOf';
import type { EvalCase } from '../voiceEvalTypes';
import type { WarmCli } from '../createWarmCli';
import { warmHandlersOf } from '../warmHandlersOf';
import { caseWorldOf } from './caseWorldOf';
import { modelBusyMsOf, type ModelSpan } from './modelBusyMsOf';
import { evalFixture, sessionOfOn } from './evalWorld';

type Params = {
  readonly store: StoryStore;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly fx: ReturnType<typeof evalFixture>;
  readonly evalCase: EvalCase;
  readonly model: EvalModel;
  readonly warm?: WarmCli;
  readonly folds?: Array<number>;
};

const FOLD_PREFIX = 'You keep a short running summary';

type AnswerResult = {
  readonly text: string;
  readonly error: string | null;
};

type WarmStartParams = {
  readonly args: { readonly systemPrompt: string };
};

type WarmAskParams = {
  readonly args: { readonly processId: string; readonly userMessage: string };
};

type SummarizeParams = {
  readonly args: {
    readonly providerId: string;
    readonly systemPrompt: string;
    readonly userMessage: string;
  };
};

export const runLoopCase = async ({
  store,
  commands,
  fx,
  evalCase,
  model,
  warm,
  folds,
}: Params): Promise<LoopObserved> => {
  const roundMs: Array<number> = [];
  const spans: Array<ModelSpan> = [];
  const startMs: Array<number> = [];
  const timings: Array<RoundTiming> = [];
  const warmFailures: Array<string> = [];
  const promptChars: Array<number> = [];
  const world = caseWorldOf({ fx, evalCase });
  const transcripts = new Map<string, string>();
  const systemPrompts = new Map<string, string>();
  const answerOf = async ({ args }: SummarizeParams): Promise<AnswerResult> => {
    const started = Date.now();
    if (args.systemPrompt.startsWith(FOLD_PREFIX)) {
      try {
        const text = await model({
          systemPrompt: args.systemPrompt,
          userMessage: args.userMessage,
        });
        folds?.push(Date.now() - started);
        return { text, error: null };
      } catch (error) {
        folds?.push(Date.now() - started);
        return { text: '', error: String(error) };
      }
    }
    promptChars.push(args.systemPrompt.length + args.userMessage.length);
    try {
      const text = await model({
        systemPrompt: args.systemPrompt,
        userMessage: args.userMessage,
      });
      roundMs.push(Date.now() - started);
      spans.push({ from: started, to: Date.now() });
      return { text, error: null };
    } catch (error) {
      roundMs.push(Date.now() - started);
      spans.push({ from: started, to: Date.now() });
      return { text: '', error: String(error) };
    }
  };
  const oneShotWarm = {
    voice_warm_start: async ({ args }: WarmStartParams) => {
      const started = Date.now();
      const processId = `eval-warm-${systemPrompts.size + 1}`;
      systemPrompts.set(processId, args.systemPrompt);
      startMs.push(Date.now() - started);
      return { processId };
    },
    voice_warm_ask: async ({ args }: WarmAskParams) => {
      const before = transcripts.get(args.processId);
      const userMessage =
        before === undefined ? args.userMessage : `${before}\n\n${args.userMessage}`;
      const asked = Date.now();
      const answer = await answerOf({
        args: {
          providerId: 'anthropic',
          systemPrompt: systemPrompts.get(args.processId) ?? '',
          userMessage,
        },
      });
      const totalMs = Date.now() - asked;
      transcripts.set(args.processId, `${userMessage}\n\nYour answer: ${answer.text}`);
      timings.push({ startMs: startMs.at(-1) ?? 0, firstByteMs: totalMs, totalMs });
      if (answer.error !== null) {
        warmFailures.push(`warm ask error: ${answer.error}`);
      }
      return {
        outcome: 'answered',
        text: answer.error ?? answer.text,
        isError: answer.error !== null,
        firstByteMs: totalMs,
        totalMs,
      };
    },
  };
  const liveWarm =
    warm === undefined
      ? null
      : warmHandlersOf({
          warm,
          onRound: ({ timing, failure, startedAt, endedAt, chars }) => {
            roundMs.push(endedAt - startedAt);
            spans.push({ from: startedAt, to: endedAt });
            promptChars.push(chars);
            timings.push(timing);
            if (failure !== null) {
              warmFailures.push(failure);
            }
          },
        });
  const stubInvoke = (): void =>
    stubStoryInvoke({
      ...world.invoke,
      summarize_session: async (params: SummarizeParams) => {
        const answer = await answerOf(params);
        return {
          stdout:
            params.args.providerId === 'anthropic'
              ? JSON.stringify({ result: answer.text, subtype: 'success' })
              : answer.text,
          stderr: answer.error ?? '',
          exitCode: answer.error === null ? 0 : 1,
        };
      },
      summarize_cancel: null,
      ...(liveWarm === null ? oneShotWarm : liveWarm),
    });
  stubInvoke();
  store.setState({
    ...fx.state,
    ...world.state,
    currentSessionId: sessionOfOn({ fx, on: evalCase.on }) ?? fx.s2.id,
    currentWorkspaceId: fx.workspace.id,
    voiceLoop: null,
    voicePlan: null,
    voiceHeard: null,
    voiceThread: null,
    voiceTurns: {},
  });
  await world.warm();
  stubInvoke();
  const spied = commands.map((command): AnyVoiceCommand =>
    command.area === 'questions'
      ? command
      : {
          ...command,
          prepare: async () => undefined,
          run: async () => ({ isOk: true, touched: [] }),
        },
  );
  const ports: VoicePorts = {
    ...voiceTestKit({ store, extra: spied }).ports,
    commands: spied,
    resolveArgs: resolveSpokenArgs,
    understand: seedUnderstand,
  };
  let error: string | null = null;
  const startedAt = Date.now();
  try {
    await store.getState().submitUtterance({
      text: evalCase.said,
      language: evalCase.lang,
      source: 'typed',
      ports,
    });
  } catch (thrown) {
    error = String(thrown);
  }
  const endedAt = Date.now();
  const totalMs = endedAt - startedAt;
  const appMs = totalMs - modelBusyMsOf({ spans, from: startedAt, to: endedAt });
  const state = store.getState();
  const items = state.voiceLoop?.items ?? [];
  const plan = state.voicePlan;
  return {
    steps: plan?.steps.map((step) => ({ commandId: step.commandId, args: step.raw })) ?? [],
    reads: items.flatMap((item) =>
      item.kind === 'read' ? [{ tool: item.tool, isUntrusted: item.isUntrusted }] : [],
    ),
    outcome: observedOutcomeOf({
      plan,
      items,
      loopStatus: state.voiceLoop?.status ?? null,
      verdict: state.voiceHeard?.verdict ?? null,
      hasQuestion: state.voiceHeard?.question !== undefined,
    }),
    roundMs,
    timings,
    promptChars,
    totalMs,
    appMs,
    reasons: failureReasonsOf({ plan, items }),
    warmFailures,
    error,
  };
};
