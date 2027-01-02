import { cachedEndedRunIdsOf } from '../../../store/slices/session-view/settle/cachedEndedRunIdsOf';
import { DEFAULT_WORKFLOW_RULES, type Session, type Workspace } from '@goodboy/types';
import type { AppState } from '../../../store/types';
import { runFolderOf } from './runFolderOf';
import { onceLimitsOf } from '../../../store/slices/permissions/onceLimitsOf';
import { stageInfosOf } from '../../../store/slices/session-view/stageInfosOf';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import { projectById } from '../../../store/slices/projects/projectIndex';
import { unpushedCommitsOf } from '../../branch/unpushedCommitsOf';
import { mobileMergeFactsOf } from '../mobileConfinement';
import { totalUsd } from '../../budget/spendFigures';
import { readyLinesOf } from '../../board/mergeTrain/readyLinesOf';
import { readyCarsOf } from '../../board/mergeTrain/readyCarsOf';
import { readyToMergeOf } from '../../board/mergeTrain/readyToMergeOf';
import { requestChecksOf } from '../../board/mergeTrain/requestChecksOf';
import { sessionTitle } from '../../../shared/utils/sessionTitle';
import { pullRequestViewOf } from '../../../store/slices/pull-request-view/pullRequestViewOf';
import type { ChatsState } from '../../../store/slices/chats/state';
import type { StarredIssuesState } from '../../../store/slices/starred-issues/state';
import { DEFAULT_AUTO_LEVEL } from '@goodboy/core/auto';
import { parseAutoLevelSetting } from '../../../store/runtime/auto/level/parseAutoLevelSetting';
import { starIdentityOf } from '../../integrations/starred/starredIssueOf';
import { isLiveSession } from './isLiveSession';
import { lineStatsOf } from './lineStatsOf';
import { summaryOf } from './summaryOf';
import { taskFactOf } from './taskFactOf';
import { pickForSessions } from './pickForSessions';
import type { WorkspaceScope } from './workspaceScope';

export type ScopeState = AppState &
  Pick<StarredIssuesState, 'starredRecords'> &
  Pick<ChatsState, 'chatsByWorkspace' | 'chatStreams'>;

type Params = {
  readonly workspace: Pick<Workspace, 'id' | 'name'>;
  readonly state: ScopeState;
  readonly sessions: ReadonlyArray<Session>;
  readonly isFullyLoaded: boolean;
};

type ReadyParams = {
  readonly state: ScopeState;
  readonly live: ReadonlyArray<Session>;
  readonly infos: ReturnType<typeof stageInfosOf>;
};

type TrainParams = {
  readonly train: ScopeState['mergeTrain'];
  readonly ids: ReadonlyArray<string>;
};

const trainOf = ({ train, ids }: TrainParams): WorkspaceScope['mergeTrain'] =>
  train !== null && train.cars.some((car) => ids.includes(car.sessionId)) ? train : null;

const readyLinesIn = ({ state, live, infos }: ReadyParams): WorkspaceScope['readyLines'] => {
  const numbers: Record<string, number> = {};
  const checks: Record<string, ReturnType<typeof requestChecksOf>> = {};
  for (const session of live) {
    const number = state.sessionGithub[session.id]?.pr?.number;
    if (number !== undefined) {
      numbers[session.id] = number;
    }
    checks[session.id] = requestChecksOf({ state, sessionId: session.id });
  }
  const rows = readyToMergeOf({ sessions: live, infos, numbers, checks });
  const cars = readyCarsOf({ state, rows });
  const titles = new Map(live.map((session) => [session.id, sessionTitle({ session })]));
  const heads = new Map<string, string | null | undefined>(
    live.map((session) => [session.id, state.sessionGithub[session.id]?.pr?.headSha]),
  );
  return readyLinesOf({ rows, cars, sessionTitles: titles }).flatMap((line) => {
    const headSha = heads.get(line.sessionId) ?? null;
    if (line.car === null || line.number === null || headSha === null) {
      return [];
    }
    return [
      {
        sessionId: line.sessionId,
        prNumber: line.number,
        headSha,
        title: line.title,
        repo: line.car.repo,
        reason: line.reason,
      },
    ];
  });
};

type HoldingParams = Pick<Params, 'state' | 'sessions'>;

const stateHolding = ({ state, sessions }: HoldingParams): ScopeState =>
  sessions.every((session) => sessionById(state.sessions, session.id) === session)
    ? state
    : { ...state, sessions };

export const scopeOfState = ({
  workspace,
  state,
  sessions,
  isFullyLoaded,
}: Params): WorkspaceScope => {
  const live = sessions.filter((session) => isLiveSession({ session }));
  const infos = stageInfosOf({ state: stateHolding({ state, sessions: live }), sessions: live });
  const facts = Object.fromEntries(
    live.map((session) => [
      session.id,
      mobileMergeFactsOf({
        state,
        sessionId: session.id,
        unpushed: isFullyLoaded
          ? unpushedCommitsOf({ state, sessionId: session.id, mountId: null })
          : 0,
      }),
    ]),
  );
  const views = Object.fromEntries(
    live.map((session) => {
      const fact = facts[session.id];
      return [
        session.id,
        fact === undefined || fact.number === null
          ? null
          : (pullRequestViewOf({
              state,
              sessionId: session.id,
              mountId: fact.mountId,
              prNumber: fact.number,
            })?.view ?? null),
      ];
    }),
  );
  const ids = live.map((session) => session.id);
  const telemetry = pickForSessions({ ids, record: state.sessionTelemetry });
  const agents = Object.values(pickForSessions({ ids, record: state.sessionPhaseRuns })).flat();
  const agentIds = agents.map((agent) => agent.id);
  return {
    workspace: { id: workspace.id, name: workspace.name },
    sessions: live,
    infos,
    openQuestions: state.sessionOpenQuestions,
    chats: state.chatsByWorkspace[workspace.id] ?? [],
    busyChatIds: (state.chatsByWorkspace[workspace.id] ?? [])
      .filter((chat) => state.chatStreams[chat.id] !== undefined)
      .map((chat) => chat.id),
    answeredQuestions: pickForSessions({ ids, record: state.sessionAnsweredQuestions }),
    artifacts: pickForSessions({ ids, record: state.sessionArtifacts }),
    artifactComments: pickForSessions({ ids, record: state.artifactComments }),
    agents: pickForSessions({ ids, record: state.sessionPhaseRuns }),
    projectNames: Object.fromEntries(
      live.map((session) => [
        session.id,
        [
          ...new Set(
            (state.sessionProjectMounts[session.id] ?? []).flatMap((mount) => {
              const project = projectById(state.projects, mount.projectId);
              return project === undefined ? [] : [project.name];
            }),
          ),
        ],
      ]),
    ),
    tasks: state.sessionExternalTasks,
    pullRequests: Object.fromEntries(
      live.map((session) => [session.id, state.sessionGithub[session.id]?.pr ?? null]),
    ),
    pullRequestFacts: facts,
    spendUsd: Object.fromEntries(
      Object.entries(telemetry).map(([id, records]) => [id, totalUsd({ records })]),
    ),
    telemetry,
    agentRunHistory: state.agentRunHistory,
    runRouting: state.runRouting,
    stepCounts: Object.fromEntries(
      [
        ...(state.phaseTemplates[workspace.id] ?? []),
        ...ids.flatMap((id) => state.sessionWorkflows[id] ?? []),
      ].map((workflow) => [workflow.id, workflow.steps.length]),
    ),
    budgets: pickForSessions({ ids, record: state.sessionBudgets }),
    slackDrafts: pickForSessions({ ids, record: state.sessionSlackDrafts }),
    trees: pickForSessions({ ids, record: state.autoTreeViews }),
    transcripts: pickForSessions({ ids: agentIds, record: state.transcripts }),
    onceLimits: Object.fromEntries(
      agents.flatMap((agent) => {
        const turn = state.agentTurnState[agent.id];
        return turn?.kind === 'blocked'
          ? [
              [
                agent.id,
                onceLimitsOf({
                  state,
                  sessionId: agent.sessionId,
                  agentId: agent.id,
                  runId: turn.runId,
                }),
              ],
            ]
          : [];
      }),
    ),
    runFolders: Object.fromEntries(
      agents
        .filter((agent) => state.agentTurnState[agent.id]?.kind === 'blocked')
        .map((agent) => [
          agent.id,
          runFolderOf({ state, sessionId: agent.sessionId, agentId: agent.id }),
        ]),
    ),
    turnStates: pickForSessions({ ids: agentIds, record: state.agentTurnState }),
    endedAgentIds: ids.flatMap((sessionId) => cachedEndedRunIdsOf({ state, sessionId })),
    decisions: pickForSessions({ ids, record: state.sessionDecisions }),
    readyLines: readyLinesIn({ state, live, infos }),
    mergeTrain: trainOf({ train: state.mergeTrain, ids }),
    fileCounts: Object.fromEntries(
      live.map((session) => [session.id, views[session.id]?.files.count ?? null]),
    ),
    lineStats: Object.fromEntries(
      live.map((session) => [session.id, lineStatsOf({ view: views[session.id] })]),
    ),
    summaries: Object.fromEntries(
      live.flatMap((session) => {
        const summary = summaryOf({ slots: state.sessionSlots[session.id] });
        return summary === null ? [] : [[session.id, summary]];
      }),
    ),
    taskFacts: Object.fromEntries(
      Object.values(state.starredRecords[workspace.id] ?? {}).flatMap((record) => {
        const identity = starIdentityOf(record);
        return identity === null
          ? []
          : [[`${identity.provider}:${identity.externalId}`, taskFactOf({ record })]];
      }),
    ),
    defaultLevel:
      parseAutoLevelSetting({ raw: state.workspaceValues[workspace.id]?.['auto.level'] ?? null })
        .defaultLevel ?? DEFAULT_AUTO_LEVEL,
    isOpen: isFullyLoaded,
    presets: (state.phaseTemplates[workspace.id] ?? [])
      .filter((workflow) => workflow.isPreset === true && workflow.deletedAt == null)
      .map((workflow) => ({ id: workflow.id, name: workflow.name })),
    projects: state.projects
      .filter((project) => project.workspaceId === workspace.id)
      .map((project) => ({ id: project.id, name: project.name })),
    defaultLimitUsd: (
      state.workspaceOverrides[workspace.id]?.workflowRules ?? DEFAULT_WORKFLOW_RULES
    ).spendLimitUsd,
  };
};
