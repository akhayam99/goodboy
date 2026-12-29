import { turnPlaceOf } from '../../../features/voice/turnPlaceOf';
import {
  askVoiceTurn,
  VOICE_LOOP_LIMITS,
  type VoiceToolResult,
  type VoiceTurnAnswer,
} from '@goodboy/core/voice';
import { standInLineOf } from '../../../features/providers/failure/standInLineOf';
import { settleGuessedSteps } from '../../../features/commands/settleGuessedSteps';
import { siteStepOf } from '../../../features/commands/site/siteStepOf';
import { askedChoiceOf } from '../../../features/voice/askedChoiceOf';
import { heardFixOf } from '../../../features/voice/heardFixOf';
import { afterMailOf } from '../../../features/voice/loop/afterMailOf';
import { afterOutsideTextOf } from '../../../features/voice/loop/afterOutsideTextOf';
import { endTextOf } from '../../../features/voice/loop/endTextOf';
import type {
  AnswerParams,
  AskedParams,
  CallsParams,
  EndParams,
  ItemsParams,
  SaveParams,
  SettledParams,
  StartParams,
} from '../../../features/voice/loop/loopRunTypes';
import { loopTurnOf } from '../../../features/voice/loop/loopTurnOf';
import { stepResultOf } from '../../../features/voice/loop/stepResultOf';
import { targetRefOf } from '../../../features/voice/loop/targetRefOf';
import { voiceTurnInputOf } from '../../../features/voice/loop/voiceTurnInputOf';
import { hasMailRead } from '../../../features/voice/thread/hasMailRead';
import { keptTurnOf } from '../../../features/voice/thread/keptTurnOf';
import { rowsShownOf } from '../../../features/voice/thread/rowsShownOf';
import { turnMemoryOf } from '../../../features/voice/thread/turnMemoryOf';
import { turnShortlistOf } from '../../../features/voice/shortlist/turnShortlistOf';
import { commandToolsOf } from '../../../features/voice/tools/commandToolsOf';
import { handleTableOf } from '../../../features/voice/tools/handleTableOf';
import { lookToolsOf } from '../../../features/voice/tools/look/lookToolsOf';
import { warmLooks } from '../../../features/voice/tools/warmLooks';
import type { LatestOnly } from '../../runtime/state-writes/latestOnly';
import { addLoopItems } from './addLoopItems';
import { appendPlanSteps } from './planSteps/appendPlanSteps';
import { lookOnce } from './looks/lookOnce';
import { planInputOf } from './planSteps/planInputOf';
import { LOOP_KEY } from './loopKey';
import { failedRouteOf } from './call/failedRouteOf';
import { lateQuestionOf } from './call/lateQuestionOf';
import { loopRouteOf, type StepsResult } from './call/loopRouteOf';
import type { LoopRuns } from './loopRuns';
import { patchHeard } from './patchHeard';
import { patchLoop } from './patchLoop';
import { PLAN_KEY } from './planKey';
import type { PlanPorts, PlanRun } from './planPorts';
import { NOT_PLANNED } from './planSteps/notPlanned';
import { noteQuestion } from './askedAbout/noteQuestion';
import { runVoicePlan } from './runVoicePlan';
import { seedPlan } from './seedPlan';
import { syncPlanHistory } from './syncPlanHistory';
import type { LoopParams, GetFn, SetFn } from './types';
import type { UtteranceRoute } from './utteranceRoute';
import { noteVoiceAnswer } from './voiceModelNotes/noteVoiceAnswer';
import { noteVoiceWorking } from './voiceModelNotes/noteVoiceWorking';
import { voiceModelComplete } from './voiceModelComplete';
import { voiceWorkspaceIdOf } from './voiceWorkspaceIdOf';
import { createVoicePhrase } from './warm/createVoicePhrase';
import { voiceWarmPool } from './warm/voiceWarmPool';
import { closeLoopTurn } from './closeLoopTurn';
import { REPLACED_BY_NEWER } from './replacedByNewer';
import { stopLoop } from './stopLoop';
import { writeTurn } from './writeTurn';
import { offeredVoiceToolsOf } from '../../../features/voice/tools/offeredVoiceToolsOf';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly latest: LatestOnly;
  readonly planPorts: PlanPorts;
  readonly runs: LoopRuns;
};

type Phase = 'thinking' | 'acting' | 'over';

export const runVoiceLoop =
  ({ set, get, latest, planPorts, runs }: Deps) =>
  async ({
    text: said,
    wholeText = said,
    language,
    ports,
    context,
    heardId,
    source,
    focus,
    workspaceId,
    isMemoryTainted,
    isOpenMic,
    answerTo,
  }: LoopParams): Promise<UtteranceRoute> => {
    const claim = latest.claim({ key: LOOP_KEY });
    const screen = ports.readScreen();
    const sessionId = screen.sessionId;
    const phraseWorkspaceId = voiceWorkspaceIdOf({ state: get(), sessionId, workspaceId });
    const handles = handleTableOf();
    const tools = offeredVoiceToolsOf({ doTools: commandToolsOf({ commands: ports.commands }) });
    const listed = new Set(
      turnShortlistOf({
        state: get(),
        sessionId,
        commands: ports.commands,
        utterance: said,
        context,
      }),
    );
    let activeRunId: string | null = null;
    let phase: Phase = 'thinking';
    let round = 0;
    let calls = 0;
    let doCount = 0;
    let reportedUpTo = 0;
    let isTainted = false;
    let isMailRead = false;
    let isTaskRead = false;
    let isFinal = false;
    let lastLookAt: number | null = null;
    let planId: string | null = null;
    let shown = wholeText;
    const results: Array<VoiceToolResult> = [];
    const phrase = createVoicePhrase({ pool: voiceWarmPool });
    let sentResults: number | undefined;
    const complete = voiceModelComplete({
      phrase,
      set,
      get,
      sessionId,
      workspaceId,
      shouldStop: () => !claim.isCurrent(),
      isMailRead: () => isMailRead,
      onRun: ({ runId }) => {
        activeRunId = runId;
      },
      onAttempt: ({ model }) => {
        if (claim.isCurrent()) {
          noteVoiceWorking({ set, model });
        }
      },
      onAnswered: ({ model }) => {
        if (claim.isCurrent()) {
          noteVoiceAnswer({ set, model });
        }
      },
      onStandIn: ({ standIn }) => {
        if (claim.isCurrent() && runs.isNewStandIn({ standIn })) {
          add({ items: [{ kind: 'standIn', text: standInLineOf({ standIn }) }] });
        }
      },
    });
    runs.start({ run: { activeRunId: () => activeRunId } });

    const add = ({ items }: ItemsParams): void => {
      addLoopItems({ set, loopId: heardId, items });
    };

    const topicId = workspaceId === null ? null : get().ensureVoiceTopic({ workspaceId });
    const meta = {
      threadId: topicId,
      workspaceId,
      place: turnPlaceOf({ state: get() }),
      origin: 'user' as const,
    };

    const save = async ({ status, outcome }: SaveParams): Promise<void> => {
      if (!claim.isCurrent()) {
        return;
      }
      const plan = planId === null ? null : get().voicePlan;
      if (plan !== null && plan.id === planId) {
        await syncPlanHistory({ set, get, planId: plan.id });
        return;
      }
      const previous = get().voiceTurns[heardId];
      const loop = get().voiceLoop;
      await writeTurn({
        set,
        get,
        entry: loopTurnOf({
          id: heardId,
          said: shown,
          source,
          language,
          outcome: outcome ?? previous?.outcome ?? '',
          status,
          createdAt: previous?.createdAt ?? new Date().toISOString(),
          meta,
          isTainted,
          items: loop !== null && loop.id === heardId ? loop.items : (previous?.items ?? []),
        }),
      });
    };

    const end = async ({
      status,
      text,
      outcome,
      headline,
      refs,
      asked,
    }: EndParams): Promise<void> => {
      phase = 'over';
      phrase.close();
      if (text !== null) {
        add({ items: [{ kind: 'end', text }] });
      }
      patchLoop({ set, loopId: heardId, patch: { status } });
      const plan = planId === null ? null : get().voicePlan;
      const loop = get().voiceLoop;
      const items = loop !== null && loop.id === heardId ? loop.items : [];
      await save({ status: status === 'failed' ? 'failed' : 'done', outcome });
      if (workspaceId === null || topicId === null) {
        return;
      }
      await get().recordVoiceTurn({
        workspaceId,
        threadId: topicId,
        turn: keptTurnOf({
          plan,
          isMailRead: hasMailRead({ items }),
          turn: {
            id: planId ?? heardId,
            said: shown,
            headline,
            isTainted,
            outcome,
            refs: plan === null ? (refs ?? []) : ports.focusOf({ plan, state: get() }),
            ...(asked === undefined ? {} : { asked: { ...asked, picked: null } }),
            ...turnMemoryOf({ items, plan }),
          },
        }),
      });
    };

    const endAsked = async ({ question, options }: AskedParams): Promise<void> => {
      patchHeard({ set, heardId, patch: { verdict: 'planned', question } });
      noteQuestion({ set, get, said, answerTo });
      await end({
        status: 'waiting',
        text: null,
        outcome: 'Asked back',
        headline: question,
        asked: { question, options },
      });
    };

    const noteHeard = ({ answer }: AnswerParams): void => {
      const isFixable = answer.kind === 'calls' || answer.kind === 'ask' || answer.kind === 'say';
      const fixed =
        source === 'voice' && isFixable ? heardFixOf({ raw: said, heard: answer.heard }) : null;
      if (fixed !== null) {
        shown = fixed;
        add({ items: [{ kind: 'heard', raw: wholeText }] });
      }
    };

    const lookRound = ({ answer }: CallsParams): void => {
      const now = Date.now();
      const state = get();
      for (const call of answer.looks) {
        if (call.tool === 'look.tools') {
          const query = call.args.query;
          const found = lookToolsOf({
            commands: ports.commands,
            tools,
            query: typeof query === 'string' ? query : '',
          });
          found.names.forEach((name) => listed.add(name));
          results.push({
            tool: call.tool,
            argsLine: JSON.stringify(call.args),
            text: found.text,
            isUntrusted: false,
          });
          continue;
        }
        const look = lookOnce({
          call,
          state,
          tools,
          handles,
          workspaceId: phraseWorkspaceId,
          now,
        });
        isTainted = isTainted || look.isOutside;
        isMailRead = isMailRead || look.isMail;
        isTaskRead = isTaskRead || look.isTask;
        lastLookAt = look.isRead ? now : lastLookAt;
        results.push(look.result);
        add({ items: [look.item] });
      }
    };

    const settled = async ({ settledPlanId }: SettledParams): Promise<void> => {
      if (phase !== 'acting' || !claim.isCurrent() || settledPlanId !== planId) {
        phrase.close();
        return;
      }
      const plan = get().voicePlan;
      if (plan === null || plan.id !== settledPlanId) {
        phrase.close();
        return;
      }
      phase = 'thinking';
      patchLoop({ set, loopId: heardId, patch: { status: 'working' } });
      for (const step of plan.steps.slice(reportedUpTo)) {
        results.push(stepResultOf({ step }));
      }
      reportedUpTo = plan.steps.length;
      if (plan.status === 'cancelled') {
        phrase.close();
        return;
      }
      if (isFinal || round >= VOICE_LOOP_LIMITS.rounds) {
        const isFailed = plan.steps.some((step) => step.status === 'failed');
        await end({
          status: isFailed ? 'failed' : 'done',
          text: endTextOf({ plan }),
          outcome: endTextOf({ plan }),
          headline: endTextOf({ plan }),
        });
        return;
      }
      isTainted = isTainted || plan.steps.some((step) => typeof step.quoted === 'string');
      await save({ status: 'running', outcome: null });
      const route = await think();
      if (route !== null) {
        phrase.close();
      }
      if (route !== null && route.kind === 'failed') {
        await end({
          status: 'failed',
          text:
            route.failure === undefined
              ? `Couldn't finish: ${route.reason}`
              : `Couldn't finish. ${route.reason}`,
          outcome: route.reason,
          headline: route.reason,
        });
      }
    };

    const startSteps = async ({ steps }: StartParams): Promise<StepsResult> => {
      const inputs = settleGuessedSteps({
        text: said,
        steps,
        commands: ports.commands,
        state: get(),
        shouldDedupe: false,
        answerTo,
        focus,
      });
      if (inputs === null) {
        if (round === 1 && planId === null) {
          return { kind: 'notUnderstood' };
        }
        results.push(NOT_PLANNED);
        return 'next';
      }
      const open = get().voicePlan;
      const firstIndex = planId === null ? 0 : (open?.steps.length ?? 0);
      doCount += inputs.length;
      phase = 'acting';
      patchHeard({ set, heardId, patch: { verdict: 'planned' } });
      patchLoop({ set, loopId: heardId, patch: { status: 'acting' } });
      if (planId === null) {
        if (open !== null && (open.status === 'running' || open.status === 'needs')) {
          await get().cancelPlan({ planId: open.id, reason: REPLACED_BY_NEWER });
          if (!claim.isCurrent()) {
            return 'over';
          }
        }
        const planClaim = latest.claim({ key: PLAN_KEY });
        const newPlanId = heardId;
        planId = newPlanId;
        const run: PlanRun = {
          ports,
          isCurrent: planClaim.isCurrent,
          isTainted: () => isTainted,
          isMemoryTainted: () => isMemoryTainted,
          isMailRead: () => isMailRead,
          isTaskRead: () => isTaskRead,
          said,
          isOpenMic,
          focus,
          workspaceId: phraseWorkspaceId,
          threadId: topicId,
          handles,
          onSettled: ({ planId: settledPlanId }) => settled({ settledPlanId }),
        };
        planPorts.save({ planId: newPlanId, run });
        seedPlan({
          set,
          planId: newPlanId,
          utterance: shown,
          language,
          source,
          steps: inputs,
          screen,
        });
        patchLoop({ set, loopId: heardId, patch: { planId: newPlanId } });
      }
      if (planId !== null && firstIndex > 0) {
        appendPlanSteps({ set, planId, firstIndex, steps: inputs });
      }
      const runningPlanId = planId;
      if (runningPlanId === null) {
        return 'over';
      }
      const run = planPorts.of({ planId: runningPlanId });
      if (run === null) {
        return 'over';
      }
      add({
        items: inputs.map((_, offset) => ({
          kind: 'action' as const,
          stepIndex: firstIndex + offset,
        })),
      });
      await syncPlanHistory({ set, get, planId: runningPlanId, meta });
      await runVoicePlan({ set, get, planId: runningPlanId, fromIndex: firstIndex, run });
      return 'wait';
    };

    const callsStep = async ({ answer }: CallsParams): Promise<StepsResult> => {
      const total = answer.looks.length + answer.dos.length;
      if (calls + total > VOICE_LOOP_LIMITS.calls) {
        await end({
          status: 'failed',
          text: `I stopped after ${VOICE_LOOP_LIMITS.calls} tool calls.`,
          outcome: `Stopped after ${VOICE_LOOP_LIMITS.calls} tool calls`,
          headline: `Stopped after ${VOICE_LOOP_LIMITS.calls} tool calls`,
        });
        return 'over';
      }
      calls += total;
      patchHeard({ set, heardId, patch: { verdict: 'planned' } });
      patchLoop({ set, loopId: heardId, patch: { calls } });
      const { looks } = answer;
      await warmLooks({ looks, state: get(), workspaceId: phraseWorkspaceId, handles });
      if (!claim.isCurrent()) {
        return 'over';
      }
      lookRound({ answer });
      patchLoop({ set, loopId: heardId, patch: { isTainted } });
      if (answer.dos.length === 0) {
        return 'next';
      }
      isFinal = answer.isFinal;
      return startSteps({ steps: answer.dos.map((call) => planInputOf({ call })) });
    };

    const answerStep = async ({ answer: given }: AnswerParams): Promise<StepsResult> => {
      const isFirst = round === 1 && planId === null && calls === 0;
      const late = lateQuestionOf({ answer: given, isFirst });
      const told = isTainted || isMemoryTainted ? afterOutsideTextOf({ answer: late }) : late;
      const answer = isMailRead ? afterMailOf({ answer: told }) : told;
      if (answer.kind === 'calls') {
        return callsStep({ answer });
      }
      const site =
        doCount > 0 || answer.kind === 'notForMe' || late.kind === 'ask'
          ? null
          : siteStepOf({ text: said, commands: ports.commands, isWholePhrase: false });
      if (site !== null) {
        isFinal = true;
        return startSteps({ steps: [site] });
      }
      if (
        answer.kind === 'clarify' ||
        answer.kind === 'notUnderstood' ||
        answer.kind === 'notForMe'
      ) {
        if (isFirst) {
          return answer;
        }
        await end({
          status: 'done',
          text: 'I could not work out the rest.',
          outcome: 'Partly understood',
          headline: 'Partly understood',
        });
        return 'over';
      }
      if (answer.kind === 'ask') {
        add({ items: [askedChoiceOf(answer)] });
        await endAsked({ question: answer.question, options: answer.options });
        return 'over';
      }
      const sayRefs = answer.targets.flatMap((handle) =>
        targetRefOf({ handle, handles, state: get(), now: Date.now() }),
      );
      patchHeard({ set, heardId, patch: { verdict: 'planned' } });
      add({
        items: [
          {
            kind: 'answer',
            markdown: answer.text,
            refs:
              sayRefs.length === 1
                ? rowsShownOf({ refs: sayRefs, rows: sayRefs, sentence: answer.text })
                : sayRefs,
            asOf: lastLookAt === null ? null : new Date(lastLookAt).toISOString(),
          },
        ],
      });
      const plan = planId === null ? null : get().voicePlan;
      const text = plan === null ? null : endTextOf({ plan });
      await end({
        status: plan?.steps.some((step) => step.status === 'failed') === true ? 'failed' : 'done',
        text,
        outcome: text ?? 'Answered',
        headline: answer.text,
        refs: sayRefs,
      });
      return 'over';
    };

    const think = async (): Promise<UtteranceRoute | null> => {
      while (claim.isCurrent()) {
        if (round >= VOICE_LOOP_LIMITS.rounds) {
          await end({
            status: 'failed',
            text: `I stopped after ${VOICE_LOOP_LIMITS.rounds} rounds.`,
            outcome: `Stopped after ${VOICE_LOOP_LIMITS.rounds} rounds`,
            headline: `Stopped after ${VOICE_LOOP_LIMITS.rounds} rounds`,
          });
          return null;
        }
        round += 1;
        patchLoop({ set, loopId: heardId, patch: { round, status: 'working' } });
        let answer: VoiceTurnAnswer;
        try {
          answer = await askVoiceTurn({
            input: voiceTurnInputOf({
              state: get(),
              sessionId,
              tools,
              shortlist: [...listed],
              said,
              language,
              context,
              round,
              callsLeft: VOICE_LOOP_LIMITS.calls - calls,
              results,
              isTainted,
              isSpoken: source === 'voice',
              isOpenMic,
              ...(sentResults === undefined ? {} : { sentResults }),
            }),
            complete,
            doOffset: doCount,
          });
        } catch (error) {
          return claim.isCurrent() ? failedRouteOf({ error }) : { kind: 'stale' };
        } finally {
          activeRunId = null;
          sentResults = results.length;
        }
        if (!claim.isCurrent()) {
          return { kind: 'stale' };
        }
        if (round === 1) {
          noteHeard({ answer });
        }
        const next = await answerStep({ answer });
        const route = loopRouteOf({ value: next });
        if (route !== null) {
          return route;
        }
        if (next !== 'next') {
          return null;
        }
        await save({ status: 'running', outcome: null });
      }
      return { kind: 'stale' };
    };

    if (get().voiceLoop?.id !== heardId) {
      stopLoop({ set, get, text: REPLACED_BY_NEWER });
      void closeLoopTurn({ set, get, text: REPLACED_BY_NEWER });
    }
    set({
      voiceAnsweredBy: null,
      voiceWorkingBy: null,
      voiceLoop: {
        id: heardId,
        said: wholeText,
        planId: null,
        status: 'working',
        round: 0,
        calls: 0,
        isTainted: false,
        items: [],
      },
    });
    const route = await think();
    if (route === null) {
      return { kind: 'looped' };
    }
    phrase.close();
    if (route.kind !== 'stale') {
      set((state) => (state.voiceLoop?.id === heardId ? { voiceLoop: null } : {}));
    }
    return route;
  };
