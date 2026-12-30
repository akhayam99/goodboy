import { turnPlaceOf } from '../../../features/voice/turnPlaceOf';
import {
  askVoiceTurn,
  VOICE_LOOP_LIMITS,
  type VoiceToolRegistry,
  type VoiceToolResult,
  type VoiceTurnAnswer,
} from '@goodboy/core/voice';
import { standInLineOf } from '../../../features/providers/failure/standInLineOf';
import { settleGuessedSteps } from '../../../features/commands/settleGuessedSteps';
import { siteStepOf } from '../../../features/commands/site/siteStepOf';
import { answerItemsOf } from '../../../features/voice/loop/answerItemsOf';
import { askedChoiceOf } from '../../../features/voice/askedChoiceOf';
import { heardFixOf } from '../../../features/voice/heardFixOf';
import { afterOutsideTextOf } from '../../../features/voice/loop/afterOutsideTextOf';
import { endTextOf } from '../../../features/voice/loop/endTextOf';
import { foundItemsOf } from '../../../features/voice/loop/foundItemsOf';
import type {
  AnswerParams,
  AskedParams,
  CallsParams,
  ItemsParams,
  SettledParams,
  StartParams,
} from '../../../features/voice/loop/loopRunTypes';
import { missedLineOf } from '../../../features/voice/loop/missedLineOf';
import { newLooksOf } from '../../../features/voice/loop/newLooksOf';
import { plainAnswerOf } from '../../../features/voice/loop/plainAnswerOf';
import { stepResultOf } from '../../../features/voice/loop/stepResultOf';
import { voiceTurnInputOf } from '../../../features/voice/loop/voiceTurnInputOf';
import { closedLooksOf } from '../../../features/voice/privateReads/closedLooksOf';
import { loadOpenReads } from '../../../features/voice/privateReads/loadOpenReads';
import type { PrivateReadId } from '../../../features/voice/privateReads/privateReadTypes';
import { readGateOf } from '../../../features/voice/privateReads/readGateOf';
import { turnShortlistOf } from '../../../features/voice/shortlist/turnShortlistOf';
import { commandToolsOf } from '../../../features/voice/tools/commandToolsOf';
import { handleTableOf } from '../../../features/voice/tools/handleTableOf';
import { phraseReadsOf } from '../../../features/voice/tools/look/untrusted/phraseReadsOf';
import { warmLooks } from '../../../features/voice/tools/warmLooks';
import type { LatestOnly } from '../../runtime/state-writes/latestOnly';
import { addLoopItems } from './loopRecord/addLoopItems';
import { appendPlanSteps } from './planSteps/appendPlanSteps';
import { createLoopRecord } from './loopRecord/createLoopRecord';
import { lookRound } from './looks/lookRound';
import { planInputOf } from './planSteps/planInputOf';
import { LOOP_KEY } from './loopKey';
import { failedRouteOf } from './call/failedRouteOf';
import { lateQuestionOf } from './call/lateQuestionOf';
import { loopRouteOf, type StepsResult } from './call/loopRouteOf';
import type { LoopRuns } from './loopRuns';
import { patchHeard } from './patchHeard';
import { patchLoop } from './loopRecord/patchLoop';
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
import { offeredVoiceToolsOf } from '../../../features/voice/tools/offeredVoiceToolsOf';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly latest: LatestOnly;
  readonly planPorts: PlanPorts;
  readonly runs: LoopRuns;
};

type LooksParams = Pick<CallsParams['answer'], 'looks'>;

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
    const doTools = commandToolsOf({ commands: ports.commands });
    let tools: VoiceToolRegistry = [];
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
    let isReadOfOthers = false;
    let privateReads: ReadonlyArray<PrivateReadId> = [];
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
      privateReads: () => privateReads,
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

    const { save, end } = createLoopRecord({
      set,
      get,
      isCurrent: claim.isCurrent,
      heardId,
      language,
      ports,
      source,
      workspaceId,
      meta,
      factsOf: () => ({ planId, shown, isTainted }),
      onEnd: () => {
        phase = 'over';
        phrase.close();
      },
    });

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

    const noteLooks = ({ looks }: LooksParams): void => {
      const now = Date.now();
      const looked = lookRound({
        looks,
        state: get(),
        tools,
        commands: ports.commands,
        handles,
        workspaceId: phraseWorkspaceId,
        now,
      });
      looked.foundTools.forEach((name) => listed.add(name));
      isTainted = isTainted || looked.isOutside;
      isReadOfOthers = isReadOfOthers || looked.isOfOthers;
      privateReads = [...privateReads, ...looked.privateReads];
      lastLookAt = looked.isRead ? now : lastLookAt;
      results.push(...looked.results);
      add({ items: looked.items });
    };

    const addFound = (): boolean => {
      const items = foundItemsOf({ handles, state: get(), lastLookAt });
      add({ items });
      return items.length > 0;
    };

    const endOutOfRounds = async (): Promise<void> => {
      addFound();
      await end({
        status: 'failed',
        text: `I stopped after ${VOICE_LOOP_LIMITS.rounds} rounds.`,
        outcome: `Stopped after ${VOICE_LOOP_LIMITS.rounds} rounds`,
        headline: `Stopped after ${VOICE_LOOP_LIMITS.rounds} rounds`,
      });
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
        if (!isFinal && !isFailed) {
          await endOutOfRounds();
          return;
        }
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
        isSpoken: source === 'voice',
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
      const reads = phraseReadsOf({ handles });
      reads.looked.clear();
      reads.listed = [];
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
          isReadOfOthers: () => isReadOfOthers,
          privateReads: () => [...new Set(privateReads)],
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
        addFound();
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
      const { looks, repeated } = newLooksOf({ looks: answer.looks, handles });
      const gate = await readGateOf({ get, looks, workspaceId: phraseWorkspaceId, isOpenMic });
      if (!claim.isCurrent()) {
        return 'over';
      }
      if (gate !== null) {
        add({ items: gate.items });
        await end(gate.end);
        return 'over';
      }
      await warmLooks({ looks, state: get(), workspaceId: phraseWorkspaceId, handles });
      if (!claim.isCurrent()) {
        return 'over';
      }
      noteLooks({ looks });
      results.push(...repeated);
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
      const answer = privateReads.length > 0 ? plainAnswerOf({ answer: told }) : told;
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
        const line = missedLineOf({ plan: planId === null ? null : get().voicePlan });
        const isShown = addFound();
        await end({
          status: 'failed',
          text: isShown && planId === null ? null : line,
          outcome: line,
          headline: line,
        });
        return 'over';
      }
      if (answer.kind === 'ask') {
        add({ items: [askedChoiceOf(answer)] });
        await endAsked({ question: answer.question, options: answer.options });
        return 'over';
      }
      const spoken = answerItemsOf({ answer, handles, state: get(), lastLookAt });
      patchHeard({ set, heardId, patch: { verdict: 'planned' } });
      add({ items: spoken.items });
      const plan = planId === null ? null : get().voicePlan;
      const text = plan === null ? null : endTextOf({ plan });
      await end({
        status: plan?.steps.some((step) => step.status === 'failed') === true ? 'failed' : 'done',
        text,
        outcome: text ?? 'Answered',
        headline: answer.text,
        refs: spoken.refs,
      });
      return 'over';
    };

    const think = async (): Promise<UtteranceRoute | null> => {
      while (claim.isCurrent()) {
        if (round >= VOICE_LOOP_LIMITS.rounds) {
          await endOutOfRounds();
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
    const openReads = await loadOpenReads({ loadSetting: get().loadSetting });
    tools = offeredVoiceToolsOf({
      doTools,
      closedLooks: closedLooksOf({ state: get(), workspaceId: phraseWorkspaceId, openReads }),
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
