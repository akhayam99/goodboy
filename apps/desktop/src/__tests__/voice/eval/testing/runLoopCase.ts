import { LOOK_TOOLS } from '@goodboy/core/voice';
import { seedUnderstand } from '../../../../features/voice/seedUnderstand';
import { objectKindOf } from '../../../../features/commands/resolve/objectKindOf';
import { resolveSpokenArgs } from '../../../../features/commands/resolve/resolveSpokenArgs';
import type { ControlKind } from '../../../../features/commands/controlKind';
import type { AnyVoiceCommand } from '../../../../features/commands/voiceCommand';
import type { VoicePorts } from '../../../../features/commands/voicePorts';
import type { AppStore } from '../../../../store/store';
import { stubStoryInvoke, voiceTestKit, type StoryStore } from '../../../../store/storyHarness';
import type { EvalModel, EvalModelPrompt, LoopObserved, RoundTiming } from '../loopEvalTypes';
import { answerTextOf } from '../answerTextOf';
import { failureReasonsOf } from '../failureReasonsOf';
import { observedOutcomeOf } from '../observedOutcomeOf';
import { inventedIdsOf } from '../inventedIdsOf';
import type { SavedOrder } from '../savedOrder';
import type { EvalCase } from '../voiceEvalTypes';
import type { WarmStartArgs, WarmStarts } from '../warmStart';
import { caseWorldOf } from './caseWorldOf';
import { modelBusyMsOf, type ModelSpan } from './modelBusyMsOf';
import { evalFixture, sessionOfOn } from './evalWorld';
import { orderStateOf } from './orderStateOf';

type Params = {
  readonly store: StoryStore;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly fx: ReturnType<typeof evalFixture>;
  readonly evalCase: EvalCase;
  readonly model: EvalModel;
  readonly folds?: Array<number>;
  readonly order?: SavedOrder;
  readonly starts: WarmStarts;
  readonly clean: AppStore;
};

const OUTSIDE_TEXT_TOOLS: ReadonlySet<string> = new Set(
  LOOK_TOOLS.filter((tool) => tool.isUntrusted).map((tool) => tool.name),
);

const FOLD_PREFIX = 'You keep a short running summary';

type AnswerResult = {
  readonly text: string;
  readonly error: string | null;
};

type WarmStartParams = {
  readonly args: WarmStartArgs;
};

type WarmAskParams = {
  readonly args: { readonly processId: string; readonly userMessage: string };
};

type SummarizeParams = {
  readonly args: {
    readonly providerId: string;
    readonly model?: string;
    readonly effort?: string | null;
    readonly systemPrompt: string;
    readonly userMessage: string;
  };
};

type PromptParams = SummarizeParams;

type StartPartParams = {
  readonly start: WarmStartArgs | undefined;
};

const modelPartOf = ({ start }: StartPartParams) => ({
  ...(start?.model === undefined ? {} : { model: start.model }),
  ...(start?.effort === undefined ? {} : { effort: start.effort }),
});

const promptOf = ({ args }: PromptParams): EvalModelPrompt => ({
  systemPrompt: args.systemPrompt,
  userMessage: args.userMessage,
  providerId: args.providerId,
  ...(args.model === undefined ? {} : { model: args.model }),
  ...(args.effort == null ? {} : { effort: args.effort }),
});

export const runLoopCase = async ({
  store,
  commands,
  fx,
  evalCase,
  model,
  folds,
  order,
  starts,
  clean,
}: Params): Promise<LoopObserved> => {
  const roundMs: Array<number> = [];
  const spans: Array<ModelSpan> = [];
  const startMs: Array<number> = [];
  const timings: Array<RoundTiming> = [];
  const warmFailures: Array<string> = [];
  const providerIds: Array<string> = [];
  const promptChars: Array<number> = [];
  const shown: Array<string> = [];
  const controls: Array<ControlKind> = [];
  const world = caseWorldOf({ fx, evalCase });
  const transcripts = new Map<string, string>();
  const answerOf = async ({ args }: SummarizeParams): Promise<AnswerResult> => {
    const started = Date.now();
    if (args.systemPrompt.startsWith(FOLD_PREFIX)) {
      try {
        const text = await model(promptOf({ args }));
        folds?.push(Date.now() - started);
        return { text, error: null };
      } catch (error) {
        folds?.push(Date.now() - started);
        return { text: '', error: String(error) };
      }
    }
    promptChars.push(args.systemPrompt.length + args.userMessage.length);
    providerIds.push(args.providerId);
    shown.push(args.systemPrompt, args.userMessage);
    try {
      const text = await model(promptOf({ args }));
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
      const processId = `eval-warm-${starts.size + 1}`;
      starts.set(processId, args);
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
          providerId: starts.get(args.processId)?.providerId ?? 'none',
          ...modelPartOf({ start: starts.get(args.processId) }),
          systemPrompt: starts.get(args.processId)?.systemPrompt ?? '',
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
      ...oneShotWarm,
    });
  stubInvoke();
  store.setState({
    ...clean,
    ...fx.state,
    voiceLoop: null,
    voicePlan: null,
    voiceHeard: null,
    voiceThread: null,
    voiceTurns: {},
    voiceTurnIds: [],
    ...world.state,
    ...(order === undefined
      ? {}
      : orderStateOf({
          order,
          workspaceId: fx.workspace.id,
          settings: world.state.settings ?? {},
        })),
    currentSessionId:
      evalCase.on === 'home' ? null : (sessionOfOn({ fx, on: evalCase.on }) ?? fx.s2.id),
    currentWorkspaceId: fx.workspace.id,
    runControl: async (params) => {
      const verdict = await clean.runControl(params);
      if (verdict === 'ran') {
        controls.push(params.control.kind);
      }
      return verdict;
    },
  });
  await world.warm();
  stubInvoke();
  const spied = commands.map((command): AnyVoiceCommand =>
    command.area === 'questions'
      ? command
      : {
          ...command,
          prepare: async () => undefined,
          run: async ({ args }) => ({
            isOk: true,
            touched: Object.entries(command.args).flatMap(([name, spec]) => {
              const id = args[name];
              return typeof id === 'string' && objectKindOf({ kind: spec.kind }) !== null
                ? [{ kind: spec.kind, id }]
                : [];
            }),
          }),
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
      source: evalCase.isSpoken === true || evalCase.isHeld === true ? 'voice' : 'typed',
      ...(evalCase.isSpoken === true ? { isOpenMic: true } : {}),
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
  const controlSteps = commands
    .filter((command) => command.control !== undefined && controls.includes(command.control))
    .map((command) => ({ commandId: command.id, args: {} }));
  const steps =
    controlSteps.length > 0
      ? controlSteps
      : (plan?.steps.map((step) => ({ commandId: step.commandId, args: step.raw })) ?? []);
  return {
    steps,
    inventedIds:
      shown.length === 0 ? [] : inventedIdsOf({ steps, commands, shown: shown.join('\n') }),
    reads: items.flatMap((item) =>
      item.kind === 'read'
        ? [
            {
              tool: item.tool,
              isUntrusted: item.isUntrusted,
              isOutsideText: OUTSIDE_TEXT_TOOLS.has(item.tool),
            },
          ]
        : [],
    ),
    outcome:
      controlSteps.length > 0
        ? 'done'
        : observedOutcomeOf({
            plan,
            items,
            loopStatus: state.voiceLoop?.status ?? null,
            verdict: state.voiceHeard?.verdict ?? null,
            hasQuestion: state.voiceHeard?.question !== undefined,
          }),
    answer: answerTextOf({ items }),
    rows: items.flatMap((item) => (item.kind === 'answer' ? item.refs.map((ref) => ref.kind) : [])),
    rowNames: items.flatMap((item) =>
      item.kind === 'answer' ? item.refs.map((ref) => ref.label) : [],
    ),
    roundMs,
    timings,
    promptChars,
    providerIds,
    totalMs,
    appMs,
    reasons: failureReasonsOf({ plan, items }),
    warmFailures,
    error,
  };
};
