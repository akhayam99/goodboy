import type { Session } from '@goodboy/types';
import { NAMES } from '../../../../shared/utils/names';
import { deriveSessionStage } from '../../../../store/slices/session-view/deriveSessionStage';
import { leadOwnMountIdOf } from '../../../auto/tree/leadOwnMountIdOf';
import { leadSpendByBranchOf } from '../../../auto/tree/leadSpendByBranchOf';
import type { BranchFacts } from '../branches/branchFactsOf';
import { branchFactsFor } from './branchFactsFor';
import type {
  BoardAgent,
  BoardAsk,
  BoardGroup,
  BoardGroupId,
  BoardLead,
  BoardRow,
  BoardSettled,
  BranchBoard,
} from './boardTypes';

export const MERGED_FOLD_LIMIT = 3;

export const NO_BRANCH_ROW_ID = 'no-branch';

const GROUP_ORDER: ReadonlyArray<BoardGroupId> = [
  'needs-you',
  'in-progress',
  'merged',
  'closed',
  'not-on-branch',
];

const FOLDED_GROUPS: ReadonlySet<BoardGroupId> = new Set<BoardGroupId>(['merged', 'closed']);

const GROUP_LABEL: Record<BoardGroupId, string> = {
  'needs-you': NAMES.needsYou,
  'in-progress': 'In progress',
  merged: 'Merged',
  closed: 'Closed',
  'not-on-branch': NAMES.notOnABranch,
};

type Params = {
  readonly session: Session;
  readonly branches: ReadonlyArray<BranchFacts>;
  readonly asks: ReadonlyArray<BoardAsk>;
  readonly agents: ReadonlyArray<BoardAgent>;
  readonly leads: ReadonlyArray<BoardLead>;
  readonly recencyByMountId?: ReadonlyMap<string, number>;
};

const NOTHING_SETTLED: BoardSettled = { spendUsd: 0, elapsedMs: 0, agentIds: [], leadIds: [] };

type LiveWork = Pick<BoardAgent, 'isRunning' | 'isBlocked' | 'isFailed'>;

const isLiveWork = ({ isRunning, isBlocked, isFailed }: LiveWork): boolean =>
  isRunning || isBlocked || isFailed;

type UniqueParams<Item extends { readonly id: string }> = {
  readonly items: ReadonlyArray<Item>;
};

const uniqueById = <Item extends { readonly id: string }>({
  items,
}: UniqueParams<Item>): ReadonlyArray<Item> => {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.id)) {
      return false;
    }
    seen.add(item.id);
    return true;
  });
};

type OwnerParams = {
  readonly mountId: string | null;
  readonly knownMountIds: ReadonlySet<string>;
};

const ownerOf = ({ mountId, knownMountIds }: OwnerParams): string | null =>
  mountId !== null && knownMountIds.has(mountId) ? mountId : null;

type LeadMountsParams = {
  readonly lead: BoardLead | null;
  readonly knownMountIds: ReadonlySet<string>;
};

const knownMountIdsOf = ({ lead, knownMountIds }: LeadMountsParams): ReadonlyArray<string> =>
  lead === null ? [] : lead.mountIds.filter((mountId) => knownMountIds.has(mountId));

type GroupParams = {
  readonly isMerged: boolean;
  readonly isClosed: boolean;
  readonly isBranchless: boolean;
  readonly isAttention: boolean;
};

const boardGroupIdOf = ({
  isMerged,
  isClosed,
  isBranchless,
  isAttention,
}: GroupParams): BoardGroupId => {
  if (isBranchless) {
    return 'not-on-branch';
  }
  if (isMerged) {
    return 'merged';
  }
  if (isClosed) {
    return 'closed';
  }
  return isAttention ? 'needs-you' : 'in-progress';
};

type RowParams = {
  readonly session: Session;
  readonly branch: BranchFacts | null;
  readonly asks: ReadonlyArray<BoardAsk>;
  readonly agents: ReadonlyArray<BoardAgent>;
  readonly leads: ReadonlyArray<BoardLead>;
  readonly spendUsd: number;
  readonly elapsedMs: number;
};

const rowOf = ({
  session,
  branch,
  asks,
  agents,
  leads,
  spendUsd,
  elapsedMs,
}: RowParams): BoardRow => {
  const stage = deriveSessionStage(branchFactsFor({ session, branch, asks, agents, leads }));
  const isClosed = branch !== null && stage.prState === 'closed';
  const isMerged =
    branch !== null && !isClosed && (branch.isFinished || stage.prState === 'merged');
  const isSettled = isMerged || isClosed;
  const askIds = asks.map((ask) => ask.id);
  const attentionId =
    stage.attention !== null && stage.attention !== 'open-question'
      ? [`${branch?.mountId ?? NO_BRANCH_ROW_ID}:${stage.attention}`]
      : [];
  const leadIds = new Set<string>(leads.map((lead) => lead.id));
  for (const agent of agents) {
    if (agent.leadId !== null) {
      leadIds.add(agent.leadId);
    }
  }
  for (const ask of asks) {
    if (ask.leadId !== null) {
      leadIds.add(ask.leadId);
    }
  }
  const request = branch?.request ?? null;
  return {
    id: branch?.mountId ?? NO_BRANCH_ROW_ID,
    mountId: branch?.mountId ?? null,
    projectId: branch?.projectId ?? null,
    projectName: branch?.projectName ?? null,
    branch: branch?.branch ?? null,
    group: boardGroupIdOf({
      isMerged,
      isClosed,
      isBranchless: branch === null,
      isAttention: stage.stage === 'attention' && !isSettled,
    }),
    isMerged,
    isClosed,
    isSettled,
    stage,
    checks: request === null || isSettled ? null : request.checks,
    askIds,
    agentIds: agents.map((agent) => agent.id),
    leadIds: [...leadIds],
    needsYouIds: isSettled ? [] : [...askIds, ...attentionId],
    spendUsd,
    elapsedMs,
  };
};

type SplitParams = {
  readonly agents: ReadonlyArray<BoardAgent>;
  readonly leads: ReadonlyArray<BoardLead>;
  readonly knownMountIds: ReadonlySet<string>;
};

const spendByMountOf = ({
  agents,
  leads,
  knownMountIds,
}: SplitParams): ReadonlyMap<string | null, number> => {
  const byMount = new Map<string | null, number>();
  const leadIds = new Set(leads.map((lead) => lead.id));
  const groups: Array<{
    readonly lead: BoardLead | null;
    readonly agents: ReadonlyArray<BoardAgent>;
  }> = leads.map((lead) => ({
    lead,
    agents: agents.filter((agent) => agent.leadId === lead.id),
  }));
  groups.push({
    lead: null,
    agents: agents.filter((agent) => agent.leadId === null || !leadIds.has(agent.leadId)),
  });
  for (const group of groups) {
    const split = leadSpendByBranchOf({
      agents: group.agents.map((agent) => ({
        agentId: agent.id,
        mountId: agent.mountId,
        spendUsd: agent.spendUsd,
      })),
      leadSpendUsd: group.lead?.spendUsd ?? 0,
      leadMountIds: knownMountIdsOf({ lead: group.lead, knownMountIds }),
    });
    for (const { mountId, spendUsd } of split) {
      const key = ownerOf({ mountId, knownMountIds });
      byMount.set(key, (byMount.get(key) ?? 0) + spendUsd);
    }
  }
  return byMount;
};

const elapsedByMountOf = ({
  agents,
  leads,
  knownMountIds,
}: SplitParams): ReadonlyMap<string | null, number> => {
  const byMount = new Map<string | null, number>();
  const entries = [
    ...agents.map((agent) => ({ mountId: agent.mountId, elapsedMs: agent.elapsedMs })),
    ...leads.map((lead) => ({
      mountId: leadOwnMountIdOf({ mountIds: knownMountIdsOf({ lead, knownMountIds }) }),
      elapsedMs: lead.elapsedMs,
    })),
  ];
  for (const { mountId, elapsedMs } of entries) {
    const key = ownerOf({ mountId, knownMountIds });
    byMount.set(key, (byMount.get(key) ?? 0) + elapsedMs);
  }
  return byMount;
};

type NewestParams = {
  readonly rows: ReadonlyArray<BoardRow>;
  readonly recencyByMountId: ReadonlyMap<string, number>;
};

const newestFirst = ({ rows, recencyByMountId }: NewestParams): ReadonlyArray<BoardRow> =>
  [...rows].sort((left, right) => {
    const leftAt = recencyByMountId.get(left.id) ?? 0;
    const rightAt = recencyByMountId.get(right.id) ?? 0;
    const byRecency = rightAt - leftAt;
    return byRecency !== 0 ? byRecency : (left.branch ?? '').localeCompare(right.branch ?? '');
  });

type GroupsParams = {
  readonly rows: ReadonlyArray<BoardRow>;
  readonly recencyByMountId: ReadonlyMap<string, number>;
};

const boardGroupsOf = ({ rows, recencyByMountId }: GroupsParams): ReadonlyArray<BoardGroup> => {
  const hasOtherBranchGroup = rows.some(
    (row) => !FOLDED_GROUPS.has(row.group) && row.group !== 'not-on-branch',
  );
  return GROUP_ORDER.flatMap((id): ReadonlyArray<BoardGroup> => {
    const members = rows.filter((row) => row.group === id);
    if (members.length === 0) {
      return [];
    }
    const isFoldable = FOLDED_GROUPS.has(id);
    const ordered = isFoldable ? newestFirst({ rows: members, recencyByMountId }) : members;
    const rowIds = ordered.map((row) => row.id);
    const isFolded = isFoldable && hasOtherBranchGroup && rowIds.length > MERGED_FOLD_LIMIT;
    const visibleRowIds = isFolded ? rowIds.slice(0, MERGED_FOLD_LIMIT) : rowIds;
    return [
      {
        id,
        label: GROUP_LABEL[id],
        rowIds,
        visibleRowIds,
        hiddenCount: rowIds.length - visibleRowIds.length,
      },
    ];
  });
};

export const branchBoardOf = ({
  session,
  branches,
  asks,
  agents,
  leads,
  recencyByMountId = new Map(),
}: Params): BranchBoard => {
  const uniqueBranches = [...new Map(branches.map((branch) => [branch.mountId, branch])).values()];
  const knownMountIds = new Set<string>(uniqueBranches.map((branch) => branch.mountId));
  const uniqueAgents = uniqueById({ items: agents });
  const uniqueAsks = uniqueById({ items: asks });
  const uniqueLeads = uniqueById({ items: leads });
  const split = { agents: uniqueAgents, leads: uniqueLeads, knownMountIds };
  const spendByMount = spendByMountOf(split);
  const elapsedByMount = elapsedByMountOf(split);
  const branchRows = uniqueBranches.map((branch) =>
    rowOf({
      session,
      branch,
      asks: uniqueAsks.filter((ask) => ask.mountId === branch.mountId),
      agents: uniqueAgents.filter((agent) => agent.mountId === branch.mountId),
      leads: uniqueLeads.filter((lead) => lead.mountIds.includes(branch.mountId)),
      spendUsd: spendByMount.get(branch.mountId) ?? 0,
      elapsedMs: elapsedByMount.get(branch.mountId) ?? 0,
    }),
  );
  const looseAsks = uniqueAsks.filter(
    (ask) => ownerOf({ mountId: ask.mountId, knownMountIds }) === null,
  );
  const looseAgents = uniqueAgents.filter(
    (agent) => ownerOf({ mountId: agent.mountId, knownMountIds }) === null,
  );
  const looseLeads = uniqueLeads.filter(
    (lead) => knownMountIdsOf({ lead, knownMountIds }).length === 0,
  );
  const looseRow = rowOf({
    session,
    branch: null,
    asks: looseAsks,
    agents: looseAgents,
    leads: looseLeads,
    spendUsd: spendByMount.get(null) ?? 0,
    elapsedMs: elapsedByMount.get(null) ?? 0,
  });
  const hasLooseWork =
    looseAsks.length > 0 || looseAgents.some(isLiveWork) || looseLeads.some(isLiveWork);
  const hasLooseRow = hasLooseWork || branchRows.length === 0;
  const looseRows = hasLooseRow ? [looseRow] : [];
  const rows = [...branchRows, ...looseRows];
  const isAlone = branchRows.length === 1 && looseRows.length === 0;
  return {
    rows,
    settled: hasLooseRow
      ? NOTHING_SETTLED
      : {
          spendUsd: looseRow.spendUsd,
          elapsedMs: looseRow.elapsedMs,
          agentIds: looseRow.agentIds,
          leadIds: looseRow.leadIds,
        },
    groups: boardGroupsOf({ rows, recencyByMountId }),
    isGrouped: !isAlone,
    isAlone,
  };
};
