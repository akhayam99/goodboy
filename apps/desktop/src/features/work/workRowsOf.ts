import type { LeadStopState } from '@goodboy/core/auto';
import type { RunState } from '@goodboy/core/run-state';
import type { AgentId, AutoTreeId, SessionId, OpenQuestion, TurnState } from '@goodboy/types';
import type { WorkFilter, WorkLead } from '../../store/slices/work/state';
import { isRunAskingOf } from '../auto/isRunAskingOf';
import { autoTreeWordOf } from '../auto/autoTreeWordOf';

export type WorkRow = Readonly<{
  treeId: AutoTreeId;
  rootAgentId: AgentId;
  sessionId: SessionId;
  sessionGoal: string;
  projectId: string | null;
  title: string;
  branches: ReadonlyArray<string>;
  projectIds: ReadonlyArray<string>;
  places: WorkLead['places'];
  lead: LeadStopState;
  run: RunState;
  agentsRunning: number;
  spentUsd: number;
  updatedAt: number;
}>;

export type WorkCounts = Readonly<Record<WorkFilter, number>>;

export type WorkRows = Readonly<{
  rows: ReadonlyArray<WorkRow>;
  counts: WorkCounts;
}>;

type Params = {
  readonly leads: ReadonlyArray<WorkLead>;
  readonly runTurns: Readonly<Record<string, TurnState | undefined>>;
  readonly questions: ReadonlyArray<OpenQuestion>;
  readonly endedAgentIds: ReadonlySet<AgentId>;
  readonly filter: WorkFilter;
};

type RowParams = {
  readonly lead: WorkLead;
  readonly runTurns: Params['runTurns'];
  readonly questions: Params['questions'];
  readonly endedAgentIds: Params['endedAgentIds'];
};

const RUNNING_DELEGATION_STATES: ReadonlySet<string> = new Set(['starting', 'running']);

const workRowOf = ({ lead, runTurns, questions, endedAgentIds }: RowParams): WorkRow => {
  const { view } = lead;
  const word = autoTreeWordOf({
    view,
    rootTurn: runTurns[view.tree.rootAgentId] ?? null,
    isEnded: endedAgentIds.has(view.tree.rootAgentId),
    isRunAsking: isRunAskingOf({ view, turnOf: ({ agentId }) => runTurns[agentId], questions }),
  });
  const rootAsk = view.rootAsk?.trim() ?? '';
  return {
    treeId: lead.treeId,
    rootAgentId: view.tree.rootAgentId,
    sessionId: lead.sessionId,
    sessionGoal: lead.sessionGoal,
    projectId: lead.projectId,
    title: rootAsk.length > 0 ? rootAsk : lead.sessionGoal,
    branches: lead.branches,
    projectIds: lead.projectIds,
    places: lead.places,
    lead: word.lead,
    run: word.run,
    agentsRunning: view.delegations.filter(
      (delegation) =>
        delegation.generation === view.tree.generation &&
        RUNNING_DELEGATION_STATES.has(delegation.state),
    ).length,
    spentUsd: view.budget?.spentUsd ?? 0,
    updatedAt: view.tree.updatedAt,
  };
};

type MatchParams = {
  readonly row: WorkRow;
};

type Match = (params: MatchParams) => boolean;

const isOpenLead: Match = ({ row }) =>
  row.lead.stop === 'resting' || (row.run !== 'over' && row.run !== 'stopped');

const MATCHES = {
  open: isOpenLead,
  needsYou: ({ row }) => row.run === 'needsYou',
  working: ({ row }) => row.run === 'running',
  finished: ({ row }) => row.run === 'over',
} as const satisfies Readonly<Record<WorkFilter, Match>>;

type CountParams = {
  readonly rows: ReadonlyArray<WorkRow>;
  readonly filter: WorkFilter;
};

const rowCountOf = ({ rows, filter }: CountParams): number =>
  rows.filter((row) => MATCHES[filter]({ row })).length;

export const workRowsOf = ({
  leads,
  runTurns,
  questions,
  endedAgentIds,
  filter,
}: Params): WorkRows => {
  const all = leads
    .map((lead) => workRowOf({ lead, runTurns, questions, endedAgentIds }))
    .sort((a, b) => {
      const byUpdate = b.updatedAt - a.updatedAt;
      return byUpdate !== 0 ? byUpdate : a.treeId.localeCompare(b.treeId);
    });
  return {
    rows: all.filter((row) => MATCHES[filter]({ row })),
    counts: {
      open: rowCountOf({ rows: all, filter: 'open' }),
      needsYou: rowCountOf({ rows: all, filter: 'needsYou' }),
      working: rowCountOf({ rows: all, filter: 'working' }),
      finished: rowCountOf({ rows: all, filter: 'finished' }),
    },
  };
};
