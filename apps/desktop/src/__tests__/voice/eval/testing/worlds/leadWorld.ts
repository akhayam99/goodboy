import {
  brandId,
  type Agent,
  type AgentId,
  type AutoTreeId,
  type IsoDateTime,
  type ProviderRunId,
  type TurnEvent,
} from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import { aDelegation, aPlanRow } from '../../../../../features/auto/testing/autoViewFixtures';
import type { AppStore } from '../../../../../store/store';
import { leadViewsOf } from '../leadViewsOf';
import type { CaseWorld, WorldBuilder, WorldParams } from './caseWorld';
import { questionOf } from './questionOf';
import { worldOf } from './worldOf';

type Views = AppStore['autoTreeViews'];

type FxParams = Pick<WorldParams, 'fx'>;

type AsksParams = {
  readonly agent: Agent;
  readonly commands: ReadonlyArray<string>;
};

const AT = brandId<IsoDateTime>({ value: '2026-12-15T10:05:00.000Z' });
const MID_MODEL = 'opus-5.6';
const RUN = brandId<ProviderRunId>({ value: 'run-ask' });

const asksOf = ({ agent, commands }: AsksParams): Partial<AppStore> => ({
  transcripts: {
    [agent.id]: commands.map((command, index): TurnEvent => ({
      kind: 'permission_request',
      runId: RUN,
      toolUseId: `ask-${index + 1}`,
      toolName: 'Bash',
      input: { command },
      at: AT,
    })),
  },
  agentTurnState: { [agent.id]: { kind: 'blocked', runId: RUN, blockedAt: AT } },
});

const asksWorldOf = ({ fx, evalCase }: WorldParams): CaseWorld =>
  worldOf({
    state: {
      autoTreeViews: leadViewsOf({ fx }),
      ...(evalCase.on === 'session:S1'
        ? asksOf({ agent: fx.a1, commands: ['pnpm test', 'pnpm lint'] })
        : asksOf({ agent: fx.a2, commands: ['pnpm test'] })),
    },
  });

const limitWorldOf = ({ fx }: FxParams): CaseWorld =>
  worldOf({
    state: {
      autoTreeViews: Object.fromEntries(
        Object.entries(leadViewsOf({ fx })).map(([sessionId, views]) => [
          sessionId,
          views.map((view) => ({ ...view, tree: { ...view.tree, capUsd: 2 } })),
        ]),
      ),
    },
  });

const answerWorldOf = ({ fx }: FxParams): CaseWorld =>
  worldOf({
    state: {
      autoTreeViews: leadViewsOf({ fx }),
      sessionOpenQuestions: {
        [fx.s2.id]: [questionOf({ sessionId: fx.s2.id, agentId: fx.a2.id })],
      },
    },
  });

const withPlansOf = ({ fx }: FxParams): Views => {
  const views = leadViewsOf({ fx });
  const [, live] = views[fx.s2.id] ?? [];
  if (live === undefined) {
    return views;
  }
  const second = {
    ...live,
    tree: {
      ...live.tree,
      id: brandId<AutoTreeId>({ value: 'tree-s2-second' }),
      rootAgentId: brandId<AgentId>({ value: 'agent-lead-s2-second' }),
    },
  };
  return {
    [fx.s1.id]: (views[fx.s1.id] ?? []).map((view) => ({
      ...view,
      artifacts: [aPlanRow({ title: 'Round half to even, then backfill' })],
    })),
    [fx.s2.id]: [live, second].map((view, index) => ({
      ...view,
      artifacts: [aPlanRow({ title: `Drop the old webhook table, option ${index + 1}` })],
    })),
  };
};

const idleReviewerOf = ({ fx }: FxParams): Partial<AppStore> => ({
  agentTurnState: {},
  selectedAgentId: { [fx.s2.id]: fx.a2.id },
  sessionOpenQuestions: { [fx.s2.id]: [] },
});

const reviewerWorldOf = ({
  fx,
  change,
}: FxParams & { readonly change: Partial<Agent> }): CaseWorld =>
  worldOf({
    state: {
      ...idleReviewerOf({ fx }),
      sessionPhaseRuns: { ...fx.state.sessionPhaseRuns, [fx.s2.id]: [{ ...fx.a2, ...change }] },
    },
  });

const adoptedWorldOf = ({ fx }: FxParams): CaseWorld => {
  const views = leadViewsOf({ fx });
  const adopted = {
    ...aDelegation({ key: 'reviewer', role: 'reviewer', state: 'running' }),
    childAgentId: fx.a2.id,
    isAdopted: true,
  };
  return worldOf({
    state: {
      ...idleReviewerOf({ fx }),
      autoTreeViews: {
        ...views,
        [fx.s2.id]: (views[fx.s2.id] ?? []).map((view) =>
          view.tree.phase === 'finished' ? view : { ...view, delegations: [adopted] },
        ),
      },
    },
  });
};

const restingLeadWorldOf = ({ fx }: FxParams): CaseWorld => {
  const views = leadViewsOf({ fx });
  const live = (views[fx.s2.id] ?? []).filter((view) => view.tree.phase !== 'finished');
  const leads = live.map((view) =>
    anAgent({
      id: view.tree.rootAgentId,
      sessionId: fx.s2.id,
      kind: 'auto',
      name: 'Lead',
      status: 'completed',
    }),
  );
  return worldOf({
    state: {
      autoTreeViews: { [fx.s2.id]: live },
      sessionPhaseRuns: { ...fx.state.sessionPhaseRuns, [fx.s2.id]: [fx.a2, ...leads] },
    },
  });
};

const openLeadWorldOf = ({ fx }: FxParams): CaseWorld => {
  const views = leadViewsOf({ fx });
  const roots = (views[fx.s2.id] ?? []).map((view, index) =>
    anAgent({
      id: view.tree.rootAgentId,
      sessionId: fx.s2.id,
      kind: 'auto',
      name: `Webhook work ${index + 1}`,
    }),
  );
  return worldOf({
    state: {
      autoTreeViews: views,
      sessionPhaseRuns: { ...fx.state.sessionPhaseRuns, [fx.s2.id]: [fx.a2, ...roots] },
      selectedAgentId: { [fx.s2.id]: roots[0]?.id ?? null },
      agentModelOverride: Object.fromEntries(roots.map((root) => [root.id, MID_MODEL])),
    },
  });
};

export const leadWorld: WorldBuilder = ({ fx, evalCase, commandId }) => {
  if (evalCase.id.startsWith('lead-shown-')) {
    return openLeadWorldOf({ fx });
  }
  if (evalCase.plan.length > 1 && evalCase.plan.some((step) => step.cmd === 'lead.send')) {
    return worldOf({ state: { autoTreeViews: leadViewsOf({ fx }) } });
  }
  switch (commandId) {
    case 'projectAsk.discard':
      return worldOf({ state: { autoTreeViews: leadViewsOf({ fx }) } });
    case 'lead.raiseBudget':
      return limitWorldOf({ fx });
    case 'agent.model':
      return evalCase.expect === 'clarify'
        ? null
        : worldOf({ state: { agentModelOverride: { [fx.a1.id]: MID_MODEL } } });
    case 'lead.allow':
    case 'lead.deny':
      return asksWorldOf({ fx, evalCase, commandId });
    case 'lead.answer':
    case 'question.open':
    case 'question.openAsker':
      return answerWorldOf({ fx });
    case 'plan.approve':
    case 'plan.requestChanges':
      return worldOf({ state: { autoTreeViews: withPlansOf({ fx }) } });
    case 'agent.moveToAuto':
      return worldOf({ state: idleReviewerOf({ fx }) });
    case 'agent.done':
      return /\blead\b/i.test(evalCase.said)
        ? restingLeadWorldOf({ fx })
        : reviewerWorldOf({ fx, change: { status: 'failed' } });
    case 'agent.reopen':
      return reviewerWorldOf({ fx, change: { status: 'stopped', doneAt: AT } });
    case 'agent.detachFromAuto':
      return adoptedWorldOf({ fx });
    default:
      return null;
  }
};
