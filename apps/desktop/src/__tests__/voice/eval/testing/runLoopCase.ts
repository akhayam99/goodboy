import { seedUnderstand } from '../../../../features/voice/seedUnderstand';
import { resolveSpokenArgs } from '../../../../features/commands/resolve/resolveSpokenArgs';
import type { AnyVoiceCommand } from '../../../../features/commands/voiceCommand';
import type { VoicePorts } from '../../../../features/commands/voicePorts';
import { stubStoryInvoke, voiceTestKit, type StoryStore } from '../../../../store/storyHarness';
import type { EvalModel, LoopObserved } from '../loopEvalTypes';
import { failureReasonsOf } from '../failureReasonsOf';
import { observedOutcomeOf } from '../observedOutcomeOf';
import type { EvalCase } from '../voiceEvalTypes';
import { caseWorldOf } from './caseWorldOf';
import { modelBusyMsOf, type ModelSpan } from './modelBusyMsOf';
import { evalFixture, sessionOfOn } from './evalWorld';

type Params = {
  readonly store: StoryStore;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly fx: ReturnType<typeof evalFixture>;
  readonly evalCase: EvalCase;
  readonly model: EvalModel;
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
}: Params): Promise<LoopObserved> => {
  const roundMs: Array<number> = [];
  const spans: Array<ModelSpan> = [];
  const promptChars: Array<number> = [];
  const world = caseWorldOf({ fx, evalCase });
  const stubInvoke = (): void =>
    stubStoryInvoke({
      ...world.invoke,
      summarize_session: async ({ args }: SummarizeParams) => {
        const started = Date.now();
        const spanOf = (): ModelSpan => ({ from: started, to: Date.now() });
        promptChars.push(args.systemPrompt.length + args.userMessage.length);
        try {
          const text = await model({
            systemPrompt: args.systemPrompt,
            userMessage: args.userMessage,
          });
          roundMs.push(Date.now() - started);
          spans.push(spanOf());
          return {
            stdout:
              args.providerId === 'anthropic'
                ? JSON.stringify({ result: text, subtype: 'success' })
                : text,
            stderr: '',
            exitCode: 0,
          };
        } catch (error) {
          roundMs.push(Date.now() - started);
          spans.push(spanOf());
          return { stdout: '', stderr: String(error), exitCode: 1 };
        }
      },
      summarize_cancel: null,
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
    promptChars,
    totalMs,
    appMs,
    reasons: failureReasonsOf({ plan, items }),
    error,
  };
};
