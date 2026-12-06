import { isAgentSettled } from '@goodboy/core/workflows';
import type { TimelineAgentEntry, TimelineTopLevelEntry } from '../buildTimelineGroups';
import { isEmptyDecisionDiff } from '../sessionEventPresentation';
import {
  addDecisionTotals,
  answeredCountOf,
  contextPayloadOf,
  laneRootOf,
  type DecisionTotals,
} from '../laneFacts';
import { subagentsExpandId } from '../subagentSummary';
import type { TimelineExplodeSlot } from './streamTypes';
import { isBranchSettled, subagentsFoldOf, type EmitContext } from './agentRows';

export type LaneFacts = {
  readonly rows: number;
  readonly answered: number;
  readonly hasOpen: boolean;
  readonly contextTotals: DecisionTotals;
  readonly newestAt: string | null;
};

export const NO_LANE_FACTS: LaneFacts = {
  rows: 0,
  answered: 0,
  hasOpen: false,
  contextTotals: {},
  newestAt: null,
};

const newerOf = ({
  first,
  second,
}: {
  readonly first: string | null;
  readonly second: string | null;
}): string | null => {
  if (first === null) {
    return second;
  }
  if (second === null) {
    return first;
  }
  return first.localeCompare(second) >= 0 ? first : second;
};

export const NO_LANES: ReadonlyMap<string, LaneFacts> = new Map();

const isLaneEntryShown = ({
  entry,
  context,
}: {
  readonly entry: TimelineTopLevelEntry;
  readonly context: EmitContext;
}): boolean => {
  if (entry.kind === 'question') {
    return context.showQuestions;
  }
  if (entry.kind === 'plan' || entry.kind === 'artifact') {
    return true;
  }
  if (entry.kind === 'event') {
    return !isEmptyDecisionDiff({ payload: entry.event.payload });
  }
  return entry.kind === 'learning';
};

export const laneFactsByRootId = ({
  entries,
  context,
}: {
  readonly entries: ReadonlyArray<TimelineTopLevelEntry>;
  readonly context: EmitContext;
}): ReadonlyMap<string, LaneFacts> => {
  const facts = new Map<string, LaneFacts>();
  for (const entry of entries) {
    const root = laneRootOf({ entry });
    if (root === null) {
      continue;
    }
    const current = facts.get(root) ?? NO_LANE_FACTS;
    const questions = entry.kind === 'question' ? entry.questions : [];
    const isShown = isLaneEntryShown({ entry, context });
    facts.set(root, {
      rows: current.rows + (isShown ? 1 : 0),
      newestAt: isShown ? newerOf({ first: current.newestAt, second: entry.at }) : current.newestAt,
      answered: current.answered + answeredCountOf({ entry }),
      hasOpen: current.hasOpen || questions.some((question) => question.status === 'open'),
      contextTotals: addDecisionTotals({
        totals: current.contextTotals,
        payload: contextPayloadOf({ entry }),
      }),
    });
  }
  return facts;
};

export const isTreeSettled = ({ entry }: { readonly entry: TimelineAgentEntry }): boolean =>
  isAgentSettled({ agent: entry.agent }) &&
  entry.children.every((child) => isTreeSettled({ entry: child }));

type LaneRoot = {
  readonly isOpen: boolean;
  readonly slot: TimelineExplodeSlot | null;
};

const OPEN_LANE: LaneRoot = { isOpen: true, slot: null };

export const laneRootsOf = ({
  entries,
  context,
}: {
  readonly entries: ReadonlyArray<TimelineTopLevelEntry>;
  readonly context: EmitContext;
}): ReadonlyMap<string, LaneRoot> => {
  const roots = new Map<string, LaneRoot>();
  for (const entry of entries) {
    if (entry.kind === 'agent' && entry.chain != null) {
      const fold = subagentsFoldOf({
        entry,
        lane: context.laneFacts.get(entry.id) ?? NO_LANE_FACTS,
        context,
      });
      roots.set(
        entry.id,
        fold === null
          ? OPEN_LANE
          : { isOpen: fold.isExpanded, slot: { groupId: fold.expandId, kind: 'subagents' } },
      );
    }
  }
  return roots;
};

export const liveFoldRootIds = ({
  entries,
}: {
  readonly entries: ReadonlyArray<TimelineTopLevelEntry>;
}): ReadonlyArray<string> =>
  entries.flatMap((entry) => {
    if (entry.kind === 'agent' && entry.chain != null) {
      return isBranchSettled({ entry }) ? [] : [subagentsExpandId({ parentId: entry.id })];
    }
    return [];
  });
