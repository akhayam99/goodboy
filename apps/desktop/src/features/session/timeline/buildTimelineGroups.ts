import { distinctTasks } from '../../../shared/utils/distinctTasks';
import { taskIdentityKey } from '../../../shared/utils/taskIdentityKey';
import type { SessionWorktree } from '@goodboy/db';
import type {
  Agent,
  OpenQuestion,
  PlanWithCount,
  ReportArtifact,
  SessionArtifact,
  SessionContextItem,
  SessionEvent,
  SessionExternalTask,
  SessionId,
  WireframeArtifact,
} from '@goodboy/types';
import { classifyAgent, type AgentKind } from '../agent-kind';
import { ciFixRoleOf } from '../../branch/checks/ciFixRole';
import { isAgentMissingArtifact } from '../../artifacts/turnArtifactOutcome';
import { childAgentsByParent } from '../../../shared/utils/childAgentsByParent';
import { attachedQuestionsFor } from './attachedQuestions';
import { earliestEvidence, resolveAgentCreation, type AgentCreation } from './agentCreation';
import { runIdentity, runIdentitySeed, type RunIdentity } from './runIdentity';
import type {
  TimelineBranchEntry,
  TimelineIssueEntry,
  TimelineWorkEntry,
} from './timelineFactEntries';

type TimelineChain = {
  readonly identity: RunIdentity;
};

export type TimelineAgentEntry = {
  readonly kind: 'agent';
  readonly id: string;
  readonly at: string | null;
  readonly ordinal: number;
  readonly agent: Agent;
  readonly agentKind: AgentKind;
  readonly isMissingArtifact: boolean;
  readonly stepLabel: string | null;
  readonly openQuestions: ReadonlyArray<OpenQuestion>;
  readonly terminalQuestions: ReadonlyArray<OpenQuestion>;
  readonly children: ReadonlyArray<TimelineAgentEntry>;
  readonly answers: ReadonlyArray<TimelineAnswerEntry>;
  readonly hasDuration: boolean;
  readonly chain: TimelineChain | null;
};

export type TimelinePlanEntry = {
  readonly kind: 'plan';
  readonly id: string;
  readonly at: string;
  readonly plan: PlanWithCount;
  readonly lane?: TimelineArtifactLane;
  readonly launchEntryId?: string;
};

type TimelineArtifactLane = {
  readonly identity: RunIdentity;
  readonly rootEntryId: string;
};

export type TimelineArtifactEntry = {
  readonly kind: 'artifact';
  readonly id: string;
  readonly at: string;
  readonly artifact: ReportArtifact | WireframeArtifact;
  readonly lane?: TimelineArtifactLane;
  readonly launchEntryId?: string;
};

type TimelineProjectRun = {
  readonly mounted: ReadonlyArray<string>;
  readonly detached: ReadonlyArray<string>;
};

export type TimelineHistoryBatch = {
  readonly key: string;
  readonly title: string;
  readonly sub: string;
  readonly events: ReadonlyArray<SessionEvent>;
};

export type TimelineEventEntry = {
  readonly kind: 'event';
  readonly id: string;
  readonly at: string;
  readonly event: SessionEvent;
  readonly projectRun?: TimelineProjectRun;
  readonly historyBatch?: TimelineHistoryBatch;
  readonly repeatCount?: number;
  readonly lane?: TimelineArtifactLane;
};

export type TimelineLearningEntry = {
  readonly kind: 'learning';
  readonly id: string;
  readonly at: string;
  readonly item: SessionContextItem;
  readonly lane?: TimelineArtifactLane;
  readonly launchEntryId?: string;
};

type TimelineAnswerEntry = {
  readonly kind: 'answer';
  readonly id: string;
  readonly at: string;
  readonly question: OpenQuestion;
};

type TimelineQuestionLane = {
  readonly identity: RunIdentity;
  readonly rootEntryId: string;
};

export type TimelineQuestionEntry = {
  readonly kind: 'question';
  readonly id: string;
  readonly at: string;
  readonly questions: ReadonlyArray<OpenQuestion>;
  readonly lane: TimelineQuestionLane | null;
};

export type TimelineTopLevelEntry =
  | TimelineAgentEntry
  | TimelinePlanEntry
  | TimelineArtifactEntry
  | TimelineIssueEntry
  | TimelineBranchEntry
  | TimelineWorkEntry
  | TimelineEventEntry
  | TimelineLearningEntry
  | TimelineQuestionEntry;

export type TimelineModel = {
  readonly entries: ReadonlyArray<TimelineTopLevelEntry>;
};

type Params = {
  readonly sessionId: SessionId;
  readonly agents: ReadonlyArray<Agent>;
  readonly plans: ReadonlyArray<PlanWithCount>;
  readonly artifacts: ReadonlyArray<SessionArtifact>;
  readonly externalTasks: ReadonlyArray<SessionExternalTask>;
  readonly questions: ReadonlyArray<OpenQuestion>;
  readonly worktrees: ReadonlyArray<SessionWorktree>;
  readonly events: ReadonlyArray<SessionEvent>;
  readonly learnings?: ReadonlyArray<SessionContextItem>;
  readonly agentKindOverride: Readonly<Record<string, AgentKind>>;
};

type WorktreeParams = {
  readonly worktree: SessionWorktree;
};

type SortableEntry = {
  readonly at: string | null;
  readonly ordinal: number;
  readonly id: string;
};

type LaneOwner = {
  readonly id: string;
  readonly createdAt: string | null;
};

const timestampForWorktree = ({ worktree }: WorktreeParams): string =>
  new Date(worktree.createdAt).toISOString();

type BuildAnswersParams = {
  readonly questions: ReadonlyArray<OpenQuestion>;
  readonly parentId: string;
};

const buildAnswers = ({
  questions,
  parentId,
}: BuildAnswersParams): ReadonlyArray<TimelineAnswerEntry> =>
  questions.flatMap((question) => {
    if (question.status !== 'answered' || question.answeredAt == null) {
      return [];
    }
    return [
      {
        kind: 'answer',
        id: `answer:${parentId}:${question.id}`,
        at: question.answeredAt,
        question,
      },
    ];
  });

const compareNewestFirst = (first: SortableEntry, second: SortableEntry): number => {
  if (first.at != null && second.at != null && first.at !== second.at) {
    return second.at.localeCompare(first.at);
  }
  if (first.at == null && second.at != null) {
    return -1;
  }
  if (first.at != null && second.at == null) {
    return 1;
  }
  return second.ordinal - first.ordinal || first.id.localeCompare(second.id);
};

const NO_LEARNINGS: ReadonlyArray<SessionContextItem> = [];

const agentIdsOfTree = ({
  entry,
}: {
  readonly entry: TimelineAgentEntry;
}): ReadonlyArray<string> => [
  entry.agent.id,
  ...entry.children.flatMap((child) => agentIdsOfTree({ entry: child })),
];

export const buildTimelineGroups = ({
  sessionId,
  agents,
  plans,
  artifacts,
  externalTasks,
  questions,
  worktrees,
  events,
  learnings = NO_LEARNINGS,
  agentKindOverride,
}: Params): TimelineModel => {
  const readableArtifacts: ReadonlyArray<ReportArtifact | WireframeArtifact> = artifacts.flatMap(
    (artifact) => (artifact.kind === 'plan' ? [] : [artifact]),
  );
  const seed = runIdentitySeed({ sessionId });
  const liveAgents = agents.filter((agent) => agent.deletedAt == null);
  const creations = resolveAgentCreation({ agents: liveAgents });
  const byOrdinal = [...liveAgents].sort((first, second) => first.ordinal - second.ordinal);

  const childrenByParentId = childAgentsByParent({
    agents: byOrdinal.filter(
      (agent) =>
        agent.parentAgentId == null ||
        ciFixRoleOf({
          agent,
          kind: classifyAgent({ agent, override: agentKindOverride[agent.id] ?? null }),
        }) !== 'fix',
    ),
  });

  const liveAgentById = new Map(byOrdinal.map((agent) => [agent.id, agent]));
  const chainRootIdByAgentId = new Map<string, Agent['id']>();
  for (const agent of byOrdinal) {
    const visitedAgentIds = new Set<string>();
    let currentAgent: Agent | undefined = agent;
    while (currentAgent != null && !visitedAgentIds.has(currentAgent.id)) {
      visitedAgentIds.add(currentAgent.id);
      if (currentAgent.parentAgentId == null) {
        chainRootIdByAgentId.set(agent.id, currentAgent.id);
        break;
      }
      currentAgent = liveAgentById.get(currentAgent.parentAgentId);
    }
  }

  const chainRoots = byOrdinal.filter(
    (agent) => agent.parentAgentId == null && (childrenByParentId.get(agent.id) ?? []).length > 0,
  );
  const chainRootIds = new Set(chainRoots.map((agent) => agent.id));
  const laneOwners: ReadonlyArray<LaneOwner> = [
    ...chainRoots.map((agent) => ({
      id: agent.id,
      createdAt: earliestEvidence({ agent }),
    })),
  ].sort(
    (first, second) =>
      (first.createdAt ?? '￿').localeCompare(second.createdAt ?? '￿') ||
      first.id.localeCompare(second.id),
  );
  const laneIndexById = new Map(laneOwners.map((owner, laneIndex) => [owner.id, laneIndex]));

  const identityFor = ({ runId }: { readonly runId: string }): RunIdentity => {
    const laneIndex = laneIndexById.get(runId);
    if (laneIndex === undefined) {
      throw new Error(`lane identity is missing for ${runId}`);
    }
    return runIdentity({ laneIndex, seed });
  };

  const creationOf = ({ agent }: { readonly agent: Agent }): AgentCreation =>
    creations.get(agent.id) ?? { at: null, ordinal: agent.ordinal, isRecorded: false };

  const buildAgentEntry = ({
    agent,
    stepLabel,
    chain,
  }: {
    readonly agent: Agent;
    readonly stepLabel: string | null;
    readonly chain: TimelineChain | null;
  }): TimelineAgentEntry => {
    const creation = creationOf({ agent });
    const attachedQuestions = attachedQuestionsFor({ questions, agent });
    const entryId = `agent:${agent.id}`;
    const childAgents = childrenByParentId.get(agent.id) ?? [];
    const children = childAgents
      .map((child, index) =>
        buildAgentEntry({
          agent: child,
          stepLabel: stepLabel == null ? `${index + 1}` : `${stepLabel}.${index + 1}`,
          chain,
        }),
      )
      .sort(compareNewestFirst);
    const agentKind = classifyAgent({ agent, override: agentKindOverride[agent.id] ?? null });
    return {
      kind: 'agent',
      id: entryId,
      at: creation.at,
      ordinal: agent.ordinal,
      agent,
      agentKind,
      isMissingArtifact: isAgentMissingArtifact({ agent, kind: agentKind, artifacts }),
      stepLabel,
      openQuestions: attachedQuestions.filter((question) => question.status === 'open'),
      terminalQuestions: attachedQuestions.filter((question) => question.status !== 'open'),
      children,
      answers: buildAnswers({ questions: attachedQuestions, parentId: entryId }),
      hasDuration: agent.startedAt != null && agent.completedAt != null,
      chain,
    };
  };

  const standaloneAgents = byOrdinal
    .filter((agent) => agent.parentAgentId == null)
    .map((agent) => {
      const hasDescendants = (childrenByParentId.get(agent.id) ?? []).length > 0;
      return buildAgentEntry({
        agent,
        stepLabel: null,
        chain: hasDescendants ? { identity: identityFor({ runId: agent.id }) } : null,
      });
    });
  const laneForAuthor = ({
    agentId,
  }: {
    readonly agentId: Agent['id'];
  }): { readonly lane: TimelineArtifactLane } | Record<string, never> => {
    const rootId = chainRootIdByAgentId.get(agentId);
    if (rootId == null || !chainRootIds.has(rootId)) {
      return {};
    }
    return {
      lane: { identity: identityFor({ runId: rootId }), rootEntryId: `agent:${rootId}` },
    };
  };

  const launchForAuthor = ({
    agentId,
  }: {
    readonly agentId: Agent['id'] | null | undefined;
  }): { readonly launchEntryId: string } | Record<string, never> => {
    const author = agentId == null ? undefined : liveAgentById.get(agentId);
    if (author === undefined || author.parentAgentId != null || chainRootIds.has(author.id)) {
      return {};
    }
    return { launchEntryId: `agent:${author.id}` };
  };
  const outputPlacementFor = ({
    agentId,
  }: {
    readonly agentId: Agent['id'] | null | undefined;
  }):
    | { readonly lane: TimelineArtifactLane }
    | { readonly launchEntryId: string }
    | Record<string, never> => {
    const laned = agentId == null ? {} : laneForAuthor({ agentId });
    return 'lane' in laned ? laned : launchForAuthor({ agentId });
  };

  const standalonePlans: ReadonlyArray<TimelinePlanEntry> = plans.map((plan) => ({
    kind: 'plan',
    id: `plan:${plan.id}`,
    at: plan.createdAt,
    plan,
    ...outputPlacementFor({ agentId: plan.agentId }),
  }));
  const standaloneArtifacts: ReadonlyArray<TimelineArtifactEntry> = readableArtifacts.map(
    (artifact) => ({
      kind: 'artifact',
      id: `artifact:${artifact.id}`,
      at: artifact.createdAt,
      artifact,
      ...outputPlacementFor({ agentId: artifact.agentId }),
    }),
  );

  const authorAgentIdByQuestionId = new Map<string, Agent['id']>();
  for (const candidate of byOrdinal) {
    for (const attached of attachedQuestionsFor({ questions, agent: candidate })) {
      if (!authorAgentIdByQuestionId.has(attached.id)) {
        authorAgentIdByQuestionId.set(attached.id, candidate.id);
      }
    }
  }

  const questionLaneFor = ({
    authorAgentId,
  }: {
    readonly authorAgentId: Agent['id'] | undefined;
  }): TimelineQuestionLane | null => {
    if (authorAgentId == null) {
      return null;
    }
    const rootId = chainRootIdByAgentId.get(authorAgentId) ?? authorAgentId;
    if (chainRootIds.has(rootId)) {
      return { identity: identityFor({ runId: rootId }), rootEntryId: `agent:${rootId}` };
    }
    return null;
  };

  const questionTimestamp = ({ question }: { readonly question: OpenQuestion }): string =>
    question.status === 'open'
      ? question.createdAt
      : (question.answeredAt ?? question.dismissedAt ?? question.createdAt);

  const questionEntries: ReadonlyArray<TimelineQuestionEntry> = questions.map((question) => ({
    kind: 'question',
    id: `question:${question.id}`,
    at: questionTimestamp({ question }),
    questions: [question],
    lane: questionLaneFor({ authorAgentId: authorAgentIdByQuestionId.get(question.id) }),
  }));

  const issues: ReadonlyArray<TimelineIssueEntry> = distinctTasks({ tasks: externalTasks }).map(
    ({ task }) => ({
      kind: 'issue',
      id: `issue:${taskIdentityKey({ task })}`,
      at: task.createdAt,
      task,
    }),
  );
  const linkedIssueUrls = new Set(
    events.flatMap((event) =>
      event.kind === 'issue_linked' && event.payload?.url != null ? [event.payload.url] : [],
    ),
  );
  const visibleIssues = issues.filter((entry) => !linkedIssueUrls.has(entry.task.url));
  const hasBranchEvent = events.some((event) => event.kind === 'branch_created');
  const materializedProjectIds = new Set(
    events.flatMap((event) =>
      event.kind === 'project_materialized' && event.payload?.projectId != null
        ? [event.payload.projectId]
        : [],
    ),
  );
  const branches: ReadonlyArray<TimelineBranchEntry> = hasBranchEvent
    ? []
    : worktrees
        .filter(
          (worktree) =>
            worktree.branch !== '' &&
            (worktree.projectId == null || !materializedProjectIds.has(worktree.projectId)),
        )
        .map((worktree) => ({
          kind: 'branch',
          id: `branch:${worktree.id}`,
          at: timestampForWorktree({ worktree }),
          worktree,
        }));
  const hasProjectMount = worktrees.some((worktree) => worktree.projectId != null);
  const eventEntries: ReadonlyArray<TimelineEventEntry> = events.flatMap((event) => {
    if (event.kind === 'worktree_created' && hasProjectMount) {
      return [];
    }
    return [
      {
        kind: 'event',
        id: `event:${event.id}`,
        at: event.createdAt,
        event,
      },
    ];
  });

  const learningPlacement = ({
    agentId,
  }: {
    readonly agentId: string | null | undefined;
  }):
    | { readonly lane: TimelineArtifactLane }
    | { readonly launchEntryId: string }
    | Record<string, never> => {
    return launchForAuthor({ agentId: agentId as Agent['id'] | null | undefined });
  };
  const learningEntries: ReadonlyArray<TimelineLearningEntry> = learnings
    .filter((item) => item.kind === 'learning' && item.status === 'active')
    .map((item) => ({
      kind: 'learning',
      id: `learning:${item.id}`,
      at: item.createdAt,
      item,
      ...learningPlacement({ agentId: item.source?.agentId }),
    }));

  const entries = [
    ...standaloneAgents,
    ...standalonePlans,
    ...standaloneArtifacts,
    ...questionEntries,
    ...visibleIssues,
    ...branches,
    ...eventEntries,
    ...learningEntries,
  ].sort((first, second) =>
    compareNewestFirst(
      { at: first.at, ordinal: first.kind === 'agent' ? first.ordinal : 0, id: first.id },
      { at: second.at, ordinal: second.kind === 'agent' ? second.ordinal : 0, id: second.id },
    ),
  );

  return { entries };
};
