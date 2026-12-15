import type { Agent, AgentId, OpenQuestion, TurnState } from '@goodboy/types';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { countsByStateOf } from './countsByStateOf';
import { foldsOf } from './foldsOf';
import { nodesOf } from './nodesOf';
import { numberOrderOf } from './numberOrderOf';
import { numbersOf } from './numbersOf';
import { rowOf, type RowContext } from './rowOf';
import type { RunGraph, RunGraphNote, RunGraphRow } from './runGraphTypes';
import { runParentsOf } from './runParentsOf';

type Params = {
  readonly view: AutoTreeView;
  readonly agents: ReadonlyArray<Agent>;
  readonly turnByAgentId: Readonly<Record<AgentId, TurnState | undefined>>;
  readonly openQuestionsByAgentId: Readonly<
    Record<AgentId, ReadonlyArray<OpenQuestion> | undefined>
  >;
  readonly spendByAgentId: ReadonlyMap<AgentId, number>;
  readonly gitlabHosts?: ReadonlyArray<string>;
};

type Cached = Readonly<{
  agents: ReadonlyArray<Agent>;
  turnByAgentId: Params['turnByAgentId'];
  openQuestionsByAgentId: Params['openQuestionsByAgentId'];
  spendByAgentId: ReadonlyMap<AgentId, number>;
  gitlabHosts: ReadonlyArray<string> | undefined;
  graph: RunGraph;
}>;

const cache = new WeakMap<AutoTreeView, Cached>();

const NO_HOSTS: ReadonlyArray<string> = [];

const buildOf = ({
  view,
  agents,
  turnByAgentId,
  openQuestionsByAgentId,
  spendByAgentId,
  gitlabHosts = NO_HOSTS,
}: Params): RunGraph => {
  const { nodes, folds: refusalFolds } = nodesOf({ view, agents });
  const keyByDelegationId = new Map<string, string>();
  const replacedByKeyOf = new Map<string, string>();
  for (const node of nodes) {
    for (const attempt of node.attempts) {
      keyByDelegationId.set(attempt.id, node.key);
    }
  }
  const parents = runParentsOf({
    deliveredResults: view.deliveredResults,
    refusals: view.refusals ?? [],
    keyByDelegationId,
  });
  const numbers = numbersOf({
    entries: nodes.map((node) => ({
      key: node.key,
      createdAt: node.createdAt,
      order: node.order,
      parentKey: node.isFixedParent
        ? node.fixedParentKey
        : node.spawnRunId === null
          ? null
          : parents.parentKeyOf({ runId: node.spawnRunId }),
    })),
  });
  for (const node of nodes) {
    const target = node.attempts[0]?.request['replaces'];
    const replaced = typeof target === 'string' ? keyByDelegationId.get(target) : undefined;
    if (replaced !== undefined && replaced !== node.key) {
      replacedByKeyOf.set(replaced, node.key);
    }
  }
  const notesByDelegationId = new Map<string, ReadonlyArray<RunGraphNote>>(
    refusalFolds.notesByDelegationId,
  );
  const context: RowContext = {
    numbers,
    parents,
    keyByDelegationId,
    replacedByKeyOf,
    notesByDelegationId,
    deliveredDelegationIds: new Set(view.deliveredResults.map((result) => result.delegationId)),
    boundaries: [...(view.readMessages ?? [])]
      .map((message) => message.createdAt)
      .sort((first, second) => first - second),
    turnByAgentId,
    openQuestionsByAgentId,
    spendByAgentId,
    gitlabHosts,
  };
  const rows = nodes
    .flatMap((node): ReadonlyArray<RunGraphRow> => {
      const row = rowOf({ node, context });
      return row === null ? [] : [row];
    })
    .sort((first, second) => numberOrderOf({ first: first.number, second: second.number }));
  const { items, folds } = foldsOf({ rows });
  const agentRows = rows.filter((row) => row.kind === 'agent');
  return {
    rows,
    items,
    folds,
    counts: {
      agents: agentRows.length,
      refused: rows.length - agentRows.length,
      byState: countsByStateOf({ rows }),
    },
    rowByKey: new Map(rows.map((row) => [row.key, row])),
    rowKeyByAgentId: new Map(
      rows.flatMap((row): ReadonlyArray<readonly [AgentId, string]> =>
        row.agentId === null ? [] : [[row.agentId, row.key]],
      ),
    ),
  };
};

export const runGraphOf = ({
  view,
  agents,
  turnByAgentId,
  openQuestionsByAgentId,
  spendByAgentId,
  gitlabHosts,
}: Params): RunGraph => {
  const known = cache.get(view);
  if (
    known !== undefined &&
    known.agents === agents &&
    known.turnByAgentId === turnByAgentId &&
    known.openQuestionsByAgentId === openQuestionsByAgentId &&
    known.spendByAgentId === spendByAgentId &&
    known.gitlabHosts === gitlabHosts
  ) {
    return known.graph;
  }
  const graph = buildOf({
    view,
    agents,
    turnByAgentId,
    openQuestionsByAgentId,
    spendByAgentId,
    gitlabHosts,
  });
  cache.set(view, {
    agents,
    turnByAgentId,
    openQuestionsByAgentId,
    spendByAgentId,
    gitlabHosts,
    graph,
  });
  return graph;
};
