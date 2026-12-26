import { ASSISTANT_NAME } from '../../../../features/voice/ASSISTANT_NAME';
import { objectKindOf } from '../../../../features/commands/resolve/objectKindOf';
import { resolveSpokenArgs } from '../../../../features/commands/resolve/resolveSpokenArgs';
import { valueKeyOf } from '../../../../features/commands/resolve/valueKeyOf';
import type { StepOutcome } from '../../../../features/commands/stepOutcome';
import type { AnyVoiceCommand } from '../../../../features/commands/voiceCommand';
import type { VoicePorts } from '../../../../features/commands/voicePorts';
import { openChoiceOf } from '../../../../features/voice/openChoiceOf';
import { seedUnderstand } from '../../../../features/voice/seedUnderstand';
import { focusRefsOfPlan } from '../../../../features/voice/thread/focusRefsOfPlan';
import { focusWithRowsOf } from '../../../../features/voice/thread/focusWithRowsOf';
import { voiceWarmPool } from '../../../../store/slices/voice/warm/voiceWarmPool';
import {
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../../../store/storyHarness';
import { askProviderCli } from '../askProviderCli';
import type { EvalModelPrompt } from '../loopEvalTypes';
import { gradeLiveTurn } from '../gradeLiveTurn';
import type {
  LiveConversation,
  LiveObserved,
  LiveRun,
  LiveTurn,
  LiveTurnRow,
} from '../liveConversationTypes';
import type { SavedOrder } from '../savedOrder';
import { evalFixture, idOfRef, sessionOfOn } from './evalWorld';
import { leadViewsOf } from './leadViewsOf';
import { orderStateOf } from './orderStateOf';
import { warmTranscriptOf } from './warmTranscriptOf';
import { terminalSeenWorld } from './worlds/terminalSeenWorld';

type Params = {
  readonly store: StoryStore;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly conversation: LiveConversation;
  readonly order: SavedOrder;
};

type AuxArgs = {
  readonly providerId: string;
  readonly model?: string;
  readonly effort?: string | null;
  readonly systemPrompt: string;
  readonly userMessage: string;
};

type TurnParams = {
  readonly turn: LiveTurn;
};

const LOOP_PREFIX = `You are ${ASSISTANT_NAME}, the assistant`;
const YES: Readonly<Record<string, string>> = { it: 'sì', en: 'yes' };
const WORLD_CASE = { id: 'v3-live', lang: 'en', on: 'board', said: '', plan: [] };
const UPDATE_COMMAND = 'project.updateMain';

export const runLiveConversation = async ({
  store,
  commands,
  conversation,
  order,
}: Params): Promise<ReadonlyArray<LiveTurnRow>> => {
  await resetStoryStore();
  voiceWarmPool.close();
  await openStorySqlite();
  const fx = evalFixture();
  await storySqlite().execute(
    "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, 'Northwind', 'northwind', 1, 1)",
    [fx.workspace.id],
  );
  const world = terminalSeenWorld({ fx, evalCase: WORLD_CASE });
  const answer = async (prompt: EvalModelPrompt): Promise<string> => {
    const reply = await askProviderCli({
      providerId: prompt.providerId ?? 'none',
      model: prompt.model ?? '',
      effort: prompt.effort ?? null,
      systemPrompt: prompt.systemPrompt,
      userMessage: prompt.userMessage,
    });
    return reply.text;
  };
  const stubInvoke = (): void =>
    stubStoryInvoke({
      ...world?.invoke,
      summarize_session: async ({ args }: { readonly args: AuxArgs }) => {
        if (!args.systemPrompt.startsWith(LOOP_PREFIX)) {
          return { stdout: '', stderr: 'not the coordinator', exitCode: 1 };
        }
        const text = await answer({
          systemPrompt: args.systemPrompt,
          userMessage: args.userMessage,
          providerId: args.providerId,
          ...(args.model === undefined ? {} : { model: args.model }),
          ...(args.effort == null ? {} : { effort: args.effort }),
        });
        return {
          stdout: JSON.stringify({ result: text, subtype: 'success' }),
          stderr: '',
          exitCode: 0,
        };
      },
      summarize_cancel: null,
      ...warmTranscriptOf({ answer }),
    });
  stubInvoke();
  store.setState({
    ...fx.state,
    ...orderStateOf({ order, workspaceId: fx.workspace.id }),
    ...world?.state,
    autoTreeViews: leadViewsOf({ fx }),
    currentSessionId: sessionOfOn({ fx, on: conversation.on ?? 'board' }),
    currentWorkspaceId: fx.workspace.id,
  });
  await world?.warm();
  stubInvoke();
  const projectIds: Readonly<Record<string, string>> = {
    [fx.ledger.name]: fx.ledger.id,
    [fx.payments.name]: fx.payments.id,
    [fx.notify.name]: fx.notify.id,
  };
  const updated: StepOutcome = {
    isOk: true,
    touched: [],
    answer: {
      headline: 'Updated 2 repos · 1 skipped',
      facts: [
        { label: fx.ledger.name, value: 'main updated, 3 new commits' },
        { label: fx.payments.name, value: 'skipped, it has uncommitted changes' },
        { label: fx.notify.name, value: 'main already up to date' },
      ],
      target: null,
      items: [],
      asOf: Date.now(),
    },
  };
  const runs: Array<LiveRun> = [];
  const spied = commands.map((command): AnyVoiceCommand =>
    command.area === 'questions'
      ? command
      : {
          ...command,
          prepare: async () => undefined,
          run: async ({ args }) => {
            runs.push({
              id: command.id,
              args: Object.fromEntries(
                Object.entries(args).map(([name, value]) => [name, valueKeyOf({ value })]),
              ),
            });
            if (command.id === UPDATE_COMMAND && args.project === undefined) {
              return updated;
            }
            return {
              isOk: true,
              touched: Object.entries(command.args).flatMap(([name, spec]) => {
                const id = args[name];
                return typeof id === 'string' && objectKindOf({ kind: spec.kind }) !== null
                  ? [{ kind: spec.kind, id }]
                  : [];
              }),
            };
          },
        },
  );
  const ports: VoicePorts = {
    ...voiceTestKit({ store, extra: spied }).ports,
    commands: spied,
    resolveArgs: resolveSpokenArgs,
    understand: seedUnderstand,
    focusOf: ({ plan, state }) =>
      focusRefsOfPlan({ plan, commands: spied, state, now: Date.now() }),
  };
  const say = async ({ text }: { readonly text: string }): Promise<void> => {
    await store
      .getState()
      .submitUtterance({ text, language: conversation.lang, source: 'typed', ports });
  };
  const restart = async (): Promise<void> => {
    store.setState({
      voiceThread: null,
      voiceTopics: [],
      voiceLoop: null,
      voicePlan: null,
      voiceHeard: null,
      voiceTurns: {},
      voiceTurnIds: [],
    });
    await store.getState().loadVoiceTurns({ workspaceId: fx.workspace.id });
    await store.getState().loadVoiceThread({ workspaceId: fx.workspace.id });
  };
  const observe = async ({ turn }: TurnParams): Promise<LiveObserved> => {
    if (turn.isAfterRestart === true) {
      await restart();
    }
    const before = store.getState();
    const askedId = before.voiceTurnIds[0] ?? '';
    const rowIds =
      before.voiceThread === null
        ? []
        : focusWithRowsOf({ thread: before.voiceThread }).flatMap((ref) =>
            ref.listAt === undefined ? [] : [ref.id],
          );
    const offered = (before.voicePlan?.steps ?? []).flatMap((step) =>
      step.pending?.kind === 'clarify'
        ? step.pending.candidates.map((candidate) => valueKeyOf({ value: candidate.value }))
        : [],
    );
    runs.length = 0;
    const started = Date.now();
    await store.getState().submitUtterance({
      text: turn.said,
      language: conversation.lang,
      source: turn.source,
      ports,
    });
    const ms = Date.now() - started;
    const wanted = (turn.ran ?? []).flatMap((step) => step.cmd.split('|'));
    const waitingOf = (): ReadonlyArray<string> =>
      (store.getState().voicePlan?.steps ?? []).flatMap((step) =>
        step.pending?.kind === 'confirm' ? [step.commandId] : [],
      );
    if (waitingOf().some((id) => wanted.includes(id))) {
      await say({ text: YES[conversation.lang] ?? 'yes' });
    }
    const state = store.getState();
    const row = state.voiceTurns[state.voiceTurnIds[0] ?? ''];
    const steps = state.voicePlan?.steps ?? [];
    const items = row?.items ?? [];
    const answers = [
      ...items.flatMap((item) =>
        item.kind === 'answer' ? [item.markdown, ...item.refs.map((ref) => ref.label)] : [],
      ),
      ...items.flatMap((item) => (item.kind === 'end' ? [item.text] : [])),
      ...steps.flatMap((step) => {
        const answer = step.outcome !== null && step.outcome.isOk ? step.outcome.answer : undefined;
        return answer === undefined
          ? []
          : [
              answer.headline,
              ...answer.facts.map((fact) => `${fact.label} ${fact.value}`),
              ...answer.items.map((item) => `${item.label} ${item.detail ?? ''}`),
            ];
      }),
    ];
    const picked = state.voiceTurns[askedId]?.items.flatMap((item) =>
      item.kind === 'choice' ? [item.picked] : [],
    );
    const taken = offered.findIndex((key) =>
      runs.some((run) => Object.values(run.args).includes(key)),
    );
    return {
      runs: [...runs],
      waiting: waitingOf(),
      isQuestionOpen:
        openChoiceOf({ items }) !== null || steps.some((step) => step.pending?.kind === 'clarify'),
      picked: picked?.[0] ?? (taken < 0 ? null : taken),
      shown: row?.said ?? '',
      answer: answers.join(' '),
      isNewTopic: state.voiceThread?.id !== before.voiceThread?.id,
      rowIds,
      trace: [
        ...steps.map(
          (step) =>
            `${step.commandId} ${JSON.stringify(step.raw)} ${step.status} ${step.reason ?? ''} ${step.pending?.kind ?? ''}`,
        ),
        ...items.flatMap((item) =>
          item.kind === 'choice' ? [`asked ${item.question}: ${item.options.join(' | ')}`] : [],
        ),
        ...items.flatMap((item) => (item.kind === 'read' ? [`read ${item.tool}`] : [])),
        `said back: ${answers.join(' ').slice(0, 240)}`,
      ].join(' // '),
      ms,
    };
  };
  const rows: Array<LiveTurnRow> = [];
  for (const turn of conversation.turns) {
    const observed = await observe({ turn });
    rows.push({
      conversationId: conversation.id,
      said: turn.said,
      ms: observed.ms,
      trace: observed.trace,
      grade: gradeLiveTurn({
        turn,
        observed,
        idOfRef: ({ ref }) => idOfRef({ fx, ref }) ?? projectIds[ref] ?? null,
      }),
    });
  }
  return rows;
};
