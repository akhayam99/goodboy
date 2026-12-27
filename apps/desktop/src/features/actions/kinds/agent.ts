import { ALL_READ } from '../../../shared/lib/allRead';
import { CHECK_STATE } from '../../../store/slices/notifications/errorRecovery';
import { CircleDot, MessageSquare, OctagonX, Cpu, Pencil } from '@goodboy/ui/icons';
import { parseHiddenModels, visibleCatalog } from '@goodboy/core/providers';
import { isAdoptableKind } from '@goodboy/core/auto';
import type { Agent, AgentStatus, AutoTreeId, ProviderId, SessionId } from '@goodboy/types';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import { mountChangesPlaceOf } from '../../branch/mountChangesPlaceOf';
import { agentPlace } from '../../../store/slices/navigation/place';
import { SETTING_HIDDEN_MODELS } from '../../settings/settings';
import { MOVE_TO_AUTO_EVENT, moveToAutoDetail } from '../../auto/adopt/moveToAutoEvent';
import { autoMembershipOf } from '../../auto/autoMembershipOf';
import { effectiveAgentStatusOf } from '../../workTreeModel/agentStateOf';
import { autoRestOf, type AutoRest } from '../../auto/autoRestOf';
import { TAKE_BACK_LABEL } from '../../auto/adopt/takeBackLabel';
import { isLeadRunStoppable } from '../../auto/isLeadRunStoppable';
import { stopLeadRun } from '../../auto/stopLeadRun';
import { detachFromAuto } from '../../auto/detachFromAuto';
import { AGENT_KIND_META, classifyAgent } from '../../session/agent-kind';
import { parseRunRoutes, runRoutesKey } from '../../session/startRun/runRoutesSetting';
import { NAMES } from '../../../shared/utils/names';
import {
  isAgentClosable,
  isAgentClosedByUser,
  isTurnStateLive,
} from '../../session/agent-lifecycle';
import { dispatchAfterNavigation } from '../dispatchAfterNavigation';
import { agentObjectKey } from '../agentObjectKey';
import { RENAME_REQUEST_EVENT, requestRename } from '../../../shared/utils/renameRequest';
import { OPEN_AGENT_INTENT } from '../../../shared/utils/openAgentReveal';
import { factReadOf, type FactRead } from '../../../shared/lib/factRead';
import { AGENT_CONTINUE_ACTION } from './agentContinueAction';
import { agentContinueStateOf, type AgentContinueState } from './agentContinueStateOf';
import { agentDeleteAskOf } from './agentDeleteAskOf';
import { AGENT_DONE_ACTION } from './agentDoneAction';
import { agentProviderOf } from './agentProviderOf';
import type { ActionEnv, AgentActionTarget, ObjectKindDefinition } from '../types';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import { VERBS } from '../../../shared/utils/verbs';

export type AgentFacts = {
  readonly agent: Agent;
  readonly sessionId: SessionId;
  readonly name: string;
  readonly noun: string;
  readonly isRun: boolean;
  readonly stoppableTreeId: AutoTreeId | null;
  readonly liveCount: number;
  readonly status: AgentStatus;
  readonly isTurnLive: boolean;
  readonly isTurnRunning: boolean;
  readonly hasOpenQuestion: boolean;
  readonly isClosable: boolean;
  readonly isClosedByUser: boolean;
  readonly isWorkflowStep: boolean;
  readonly hasMount: boolean;
  readonly provider: ProviderId;
  readonly read: FactRead;
  readonly modelKey: string | null;
  readonly hiddenModels: string | null;
  readonly canMoveToAuto: boolean;
  readonly isAdopted: boolean;
  readonly autoRest: AutoRest | null;
  readonly continueState: AgentContinueState;
};

const NO_MOUNT_REASON = 'This session has no folder yet';
const WAIT_FOR_TURN_REASON = 'Wait for the turn to end first.';

type OpenAgentParams = {
  readonly env: ActionEnv;
  readonly facts: AgentFacts;
};

const openAgent = ({ env, facts }: OpenAgentParams) => {
  env
    .getState()
    .navigate({ to: agentPlace({ sessionId: facts.sessionId, agentId: facts.agent.id }) });
};

export const AGENT_KIND: ObjectKindDefinition<AgentActionTarget, AgentFacts> = {
  noun: 'agent',
  readOf: ({ facts }) => (facts.autoRest === null ? { ...ALL_READ, record: facts.read } : ALL_READ),
  facts: ({ state, target }) => {
    const agent =
      (state.sessionPhaseRuns[target.sessionId] ?? []).find(
        (candidate) => candidate.id === target.agentId,
      ) ?? null;
    if (agent === null || agent.deletedAt != null) {
      return null;
    }
    const session = sessionById(state.sessions, target.sessionId) ?? null;
    const turnState = state.agentTurnState[agent.id];
    const run = (state.autoTreeViews[target.sessionId] ?? []).find(
      (view) => view.tree.rootAgentId === agent.id,
    );
    const stopIds = new Set([
      agent.id,
      ...(run?.delegations ?? []).flatMap(({ childAgentId }) =>
        childAgentId === null ? [] : [childAgentId],
      ),
    ]);
    const membership = autoMembershipOf({
      views: state.autoTreeViews[target.sessionId] ?? [],
      agentId: agent.id,
    });
    const kind = classifyAgent({ agent, override: state.agentKindOverride[agent.id] ?? null });
    const isTurnLive = isTurnStateLive({ turnState });
    const status = effectiveAgentStatusOf({ agent, turn: turnState });
    const hasOpenQuestion = (state.sessionOpenQuestions[target.sessionId] ?? []).some(
      (question) => question.status === 'open' && question.createdByAgentId === agent.id,
    );
    const provider =
      state.agentProviderOverride[agent.id] ??
      agent.providerOverride ??
      agentProviderOf({ state, session });
    const continueState = agentContinueStateOf({
      state,
      sessionId: target.sessionId,
      agent,
      status,
      provider,
      isTurnLive,
    });
    return {
      agent,
      read: factReadOf({
        hasValue:
          state.sessionOpenQuestions[target.sessionId] !== undefined &&
          state.lightAgentSessions[target.sessionId] !== true,
        hasError: false,
      }),
      sessionId: target.sessionId,
      name: agent.name,
      noun: AGENT_KIND_META[kind].noun,
      isRun: run !== undefined,
      stoppableTreeId:
        run !== undefined &&
        isLeadRunStoppable({ view: run, rootTurn: turnState ?? null, rootAgent: agent })
          ? run.tree.id
          : null,
      liveCount: [...stopIds].filter((id) =>
        isTurnStateLive({ turnState: state.agentTurnState[id] }),
      ).length,
      status,
      isTurnLive,
      isTurnRunning: turnState?.kind === 'running',
      hasOpenQuestion,
      isClosable:
        isAgentClosable({ agent, hasOpenQuestion, isTurnLive }) ||
        (status === 'stopped' && continueState !== 'none' && agent.workflowRunId == null),
      continueState,
      isClosedByUser: isAgentClosedByUser({ agent: { ...agent, status } }),
      isWorkflowStep: agent.workflowRunId != null,
      hasMount: (state.sessionProjectMounts[target.sessionId] ?? []).length > 0,
      provider,
      modelKey: state.agentModelOverride[agent.id] ?? agent.modelOverride ?? null,
      hiddenModels: state.settings?.[SETTING_HIDDEN_MODELS] ?? null,
      canMoveToAuto:
        isAdoptableKind({ kind }) &&
        agent.workflowRunId == null &&
        agent.stepId == null &&
        !membership.isMember &&
        parseRunRoutes({ raw: state.settings[runRoutesKey({ sessionId: target.sessionId })] })[
          agent.id
        ] === undefined,
      isAdopted: membership.adoption !== null,
      autoRest: autoRestOf({
        views: state.autoTreeViews[target.sessionId] ?? [],
        agentId: agent.id,
      }),
    };
  },
  actions: [
    {
      id: 'agent.open',
      label: 'Open agent',
      icon: CONCEPT_ICONS.agents,
      group: 'open',
      placement: 'palette',
      when: ({ facts, viewing }) => !(viewing?.kind === 'agent' && viewing.id === facts.agent.id),
      run: ({ facts, env }) => openAgent({ env, facts }),
    },
    {
      id: 'agent.changes',
      ...VERBS.openInChanges,
      group: 'open',
      placement: 'palette',
      when: () => true,
      blockedReason: ({ facts }) => (facts.hasMount ? null : NO_MOUNT_REASON),
      run: ({ facts, env }) =>
        env.getState().navigate({
          to: mountChangesPlaceOf({
            state: env.getState(),
            sessionId: facts.sessionId,
            mountId: facts.agent.mountId ?? null,
          }),
        }),
    },
    {
      id: 'agent.message',
      label: 'Message this agent',
      icon: MessageSquare,
      group: 'act',
      placement: 'palette',
      when: ({ facts, viewing }) =>
        !facts.isClosedByUser &&
        !facts.isAdopted &&
        !(viewing?.kind === 'agent' && viewing.id === facts.agent.id),
      run: ({ facts, env }) => {
        openAgent({ env, facts });
        dispatchAfterNavigation({
          name: 'goodboy:reveal-chat',
          detail: { intent: OPEN_AGENT_INTENT },
        });
      },
    },
    AGENT_CONTINUE_ACTION,
    {
      id: 'agent.model',
      label: 'Change model',
      icon: Cpu,
      group: 'act',
      when: ({ facts }) => !facts.isWorkflowStep && !facts.isClosedByUser,
      choices: ({ facts }) =>
        visibleCatalog({
          provider: facts.provider,
          hidden: parseHiddenModels(facts.hiddenModels),
          currentKey: facts.modelKey,
        })
          .filter((model) => model.tier === 'turn')
          .map((model) => ({
            id: model.key,
            label: model.label,
            isCurrent: model.key === facts.modelKey,
          })),
      run: async ({ facts, env, choice }) => {
        if (choice === null) {
          return;
        }
        await env.getState().setAgentConfig(facts.sessionId, facts.agent.id, {
          modelOverride: choice,
        });
      },
    },
    {
      id: 'agent.rename',
      label: 'Rename',
      icon: Pencil,
      group: 'act',
      when: () => true,
      run: ({ facts, env }) => {
        const objectKey = agentObjectKey({ agentId: facts.agent.id });
        if (requestRename({ objectKey, anchorKey: env.anchorKey })) {
          return;
        }
        openAgent({ env, facts });
        dispatchAfterNavigation({
          name: RENAME_REQUEST_EVENT,
          detail: { objectKey, anchorKey: `agent-header:${facts.agent.id}` },
        });
      },
    },
    {
      id: 'agent.stop',
      label: ({ facts }) => (facts.isRun ? NAMES.stopRun : NAMES.stop),
      icon: OctagonX,
      group: 'stop',
      pendingLabel: () => NAMES.stopping,
      when: ({ facts }) => facts.isTurnRunning || facts.stoppableTreeId !== null,
      run: async ({ facts, env }) => {
        if (facts.stoppableTreeId === null) {
          await env.getState().cancelCurrentTurn(facts.sessionId, facts.agent.id, 'user');
          return 'done';
        }
        try {
          await stopLeadRun({ treeId: facts.stoppableTreeId });
          await env.getState().loadAutoTrees({ sessionId: facts.sessionId });
          return 'done';
        } catch (error) {
          await env.getState().reportError({
            recovery: CHECK_STATE,
            title: "Couldn't stop the run",
            error,
            sessionId: facts.sessionId,
          });
          return 'unchanged';
        }
      },
    },
    AGENT_DONE_ACTION,
    {
      id: 'agent.reopen',
      label: 'Reopen',
      icon: CircleDot,
      group: 'next',
      when: ({ facts }) => facts.isClosedByUser,
      run: ({ facts, env }) => env.getState().clearAgentDone(facts.sessionId, facts.agent.id),
    },
    {
      id: 'agent.moveToAuto',
      label: NAMES.sendToLeadReadOnly,
      icon: CONCEPT_ICONS.auto,
      group: 'act',
      placement: 'palette',
      description: () => 'The Lead takes over this work and decides what comes next',
      when: ({ facts }) => facts.canMoveToAuto,
      blockedReason: ({ facts }) => (facts.isTurnLive ? WAIT_FOR_TURN_REASON : null),
      run: ({ facts, env }) => {
        openAgent({ env, facts });
        dispatchAfterNavigation({
          name: MOVE_TO_AUTO_EVENT,
          detail: moveToAutoDetail({ agentId: facts.agent.id }),
        });
      },
    },
    {
      id: 'agent.detachFromAuto',
      label: TAKE_BACK_LABEL,
      icon: CONCEPT_ICONS.auto,
      group: 'act',
      placement: 'palette',
      description: () => 'Stops the Lead from managing this agent',
      when: ({ facts }) => facts.isAdopted,
      blockedReason: ({ facts }) => (facts.isTurnLive ? WAIT_FOR_TURN_REASON : null),
      run: async ({ facts, env }) => {
        const outcome = await detachFromAuto({
          getState: env.getState,
          sessionId: facts.sessionId,
          agentId: facts.agent.id,
        });
        if (outcome.kind === 'detached') {
          return 'done';
        }
        await env.getState().reportError({
          recovery: CHECK_STATE,
          title: "Couldn't take it back from the Lead",
          error: new Error(outcome.message),
          sessionId: facts.sessionId,
        });
        return 'unchanged';
      },
    },
    {
      id: 'agent.delete',
      label: ({ facts }) => (facts.isRun ? NAMES.deleteRun : 'Delete agent'),
      icon: CONCEPT_ICONS.delete,
      group: 'danger',
      when: () => true,
      confirm: ({ facts }) => agentDeleteAskOf(facts),
      run: ({ facts, env }) => env.getState().deleteAgent(facts.sessionId, facts.agent.id),
    },
  ],
};
