import { levelGateOf } from '@goodboy/core/auto';
import type { Agent, TurnState } from '@goodboy/types';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { autoTreeLive } from '../../live-state/adapters/autoTreeLive';
import { askBarsOf, type AskBar } from '../chat/askBarOf';
import { breakerCardOf, type BreakerCard } from '../chat/breakerCardOf';
import { dockNextStepOf } from '../chat/dockNextStepOf';
import { holdCardOf, type HoldCard } from '../chat/holdCardOf';
import { leadBudgetNoticeOf, type LeadBudgetNotice } from '../chat/leadBudgetNoticeOf';
import type { NextAction } from '../chat/nextActionOf';
import { planApprovalInViewOf } from '../chat/planApprovalInViewOf';
import { projectAskOf, type ProjectAsk } from '../chat/projectAskOf';
import { pushDecisionIdOf } from '../chat/pushDecisionIdOf';
import { waitingPushesOf } from '../chat/waitingPushesOf';
import { dockPlanOf, type DockPlan } from '../dockPlanOf';
import { mergedHoldSentenceOf } from '../mergedHoldSentenceOf';
import { planAskedAtOf } from './planAskedAtOf';

type Base = Readonly<{
  id: string;
  askedAtMs: number | null;
  ownerId?: string | null;
  isBlocking: boolean;
}>;

export type LeadDecision =
  | (Base & Readonly<{ kind: 'merged'; sentence: string }>)
  | (Base & Readonly<{ kind: 'breaker'; card: BreakerCard }>)
  | (Base & Readonly<{ kind: 'blocked'; phrase: string; canRetry: boolean }>)
  | (Base & Readonly<{ kind: 'hold'; card: HoldCard }>)
  | (Base & Readonly<{ kind: 'limit'; notice: LeadBudgetNotice }>)
  | (Base & Readonly<{ kind: 'plan'; plan: DockPlan }>)
  | (Base & Readonly<{ kind: 'next'; action: NextAction }>)
  | (Base & Readonly<{ kind: 'project'; ask: ProjectAsk }>)
  | (Base & Readonly<{ kind: 'grant'; bar: AskBar }>)
  | (Base & Readonly<{ kind: 'push' }>);

type Params = {
  readonly view: AutoTreeView;
  readonly agents: ReadonlyArray<Agent>;
  readonly untold: Readonly<Record<string, string>>;
  readonly rootTurn: TurnState | null;
  readonly rootAgent: Pick<Agent, 'status' | 'stoppedBy' | 'stoppedAt'>;
  readonly isWaitingForYou: boolean;
};

type PlanParams = {
  readonly view: AutoTreeView;
  readonly plan: DockPlan | null;
};

const isPlanAskingOf = ({ view, plan }: PlanParams): boolean => {
  if (plan === null) {
    return false;
  }
  if (plan.kind !== 'settled') {
    return plan.kind === 'waiting' || plan.kind === 'failed';
  }
  const isFree =
    view.level !== undefined &&
    levelGateOf({ level: view.level, decision: { kind: 'permission', action: 'approvePlan' } }) ===
      'free';
  return !isFree && planApprovalInViewOf({ view, row: plan.row })?.state === 'needs_approval';
};

type BlockerParams = Pick<Params, 'view' | 'rootTurn' | 'rootAgent' | 'isWaitingForYou'>;

const leadBlockersOf = ({
  view,
  rootTurn,
  rootAgent,
  isWaitingForYou,
}: BlockerParams): ReadonlyArray<LeadDecision> => {
  const at = `${view.tree.id}:${view.tree.phaseRev}`;
  const base = { askedAtMs: null, isBlocking: true };
  const isRootLive = rootTurn?.kind === 'running' || rootTurn?.kind === 'starting';
  const breaker = breakerCardOf({ view });
  const hold = isWaitingForYou ? holdCardOf({ view }) : null;
  const notice = leadBudgetNoticeOf({ view, isRootLive });
  const facts = isRootLive
    ? null
    : autoTreeLive({ view, rootTurn, rootAgent, lastTool: null, project: null });
  const isBlocked =
    breaker === null && notice === null && (facts?.state === 'failed' || facts?.state === 'paused');
  return [
    ...(view.mergedHold == null
      ? []
      : [
          {
            ...base,
            id: `merged:${view.tree.id}`,
            kind: 'merged' as const,
            sentence: mergedHoldSentenceOf({ hold: view.mergedHold }),
          },
        ]),
    ...(breaker === null
      ? []
      : [{ ...base, id: `breaker:${at}`, kind: 'breaker' as const, card: breaker }]),
    ...(isBlocked && facts !== null
      ? [
          {
            ...base,
            id: `blocked:${at}`,
            kind: 'blocked' as const,
            phrase: facts.phrase,
            canRetry: facts.actions.some((action) => action.id === 'retry'),
          },
        ]
      : []),
    ...(hold === null ? [] : [{ ...base, id: `hold:${at}`, kind: 'hold' as const, card: hold }]),
    ...(notice === null
      ? []
      : [
          {
            ...base,
            id: `limit:${view.tree.id}`,
            kind: 'limit' as const,
            notice,
          },
        ]),
  ];
};

export const leadDecisionsOf = ({
  view,
  agents,
  untold,
  rootTurn,
  rootAgent,
  isWaitingForYou,
}: Params): ReadonlyArray<LeadDecision> => {
  const blockers = leadBlockersOf({ view, rootTurn, rootAgent, isWaitingForYou });
  const pushes = waitingPushesOf({ view }).map((rows): LeadDecision => {
    const delegationIds = rows.map((row) => row.delegationId);
    return {
      id: pushDecisionIdOf({ delegationIds }),
      kind: 'push',
      askedAtMs:
        view.delegations.find((delegation) => delegationIds.includes(delegation.id))?.settledAt ??
        null,
      isBlocking: false,
    };
  });
  if (blockers.some((blocker) => blocker.kind === 'hold')) {
    return [...blockers, ...pushes];
  }
  const plan = dockPlanOf({ view });
  const isPlanAsking = isPlanAskingOf({ view, plan });
  const isPlanFirst = plan?.kind === 'waiting' || plan?.kind === 'reading';
  const nextStep = isPlanFirst ? null : dockNextStepOf({ view, agents, untold });
  const nextDelegation = view.delegations.find(
    (delegation) => delegation.id === nextStep?.delegationId,
  );
  const projectAsk = isPlanFirst || nextStep !== null ? null : projectAskOf({ view });
  const refusedAt =
    [...(view.refusals ?? [])].reverse().find((row) => row.code === view.pendingRefusal?.code)
      ?.createdAt ?? null;
  return [
    ...blockers,
    ...(plan === null || !isPlanAsking
      ? []
      : [
          {
            id: `plan:${plan.row.artifact.artifactId}`,
            kind: 'plan' as const,
            askedAtMs: planAskedAtOf({ view, row: plan.row }),
            isBlocking: false,
            plan,
          },
        ]),
    ...(nextStep === null
      ? []
      : [
          {
            id: `next:${nextStep.delegationId}`,
            kind: 'next' as const,
            askedAtMs: nextDelegation?.createdAt ?? null,
            ownerId: nextStep.delegationId,
            isBlocking: false,
            action: nextStep,
          },
        ]),
    ...(projectAsk === null
      ? []
      : [
          {
            id: `project:${projectAsk.key}`,
            kind: 'project' as const,
            askedAtMs: refusedAt,
            isBlocking: false,
            ask: projectAsk,
          },
        ]),
    ...askBarsOf({ view }).map((bar) => ({
      id: bar.askId,
      kind: 'grant' as const,
      askedAtMs: bar.askedAtMs,
      ownerId: bar.ownerId,
      isBlocking: false,
      bar,
    })),
    ...pushes,
  ];
};
