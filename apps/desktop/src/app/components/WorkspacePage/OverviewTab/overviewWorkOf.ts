import type {
  ProjectId,
  PullRequestState,
  Session,
  SessionId,
  SessionProjectMount,
  SessionStageInfo,
} from '@goodboy/types';
import { pullRequestGroupOf } from '../../../../store/slices/session-view/pullRequestGroup';
import { projectLineOf } from '../../../../features/workspace/components/StageBoard/projectLineOf';
import { pullRequestWordOf } from './pullRequestWordOf';

export type OverviewPullRequest = {
  readonly sessionId: SessionId;
  readonly number: number;
  readonly title: string;
  readonly repo: string;
  readonly word: string;
  readonly updatedAt: string;
};

export type ProjectWork = {
  readonly sessions: number;
  readonly pullRequests: number;
};

export type OverviewWork = {
  readonly pullRequests: ReadonlyArray<OverviewPullRequest>;
  readonly byProject: Readonly<Record<ProjectId, ProjectWork>>;
};

type Params = {
  readonly sessions: ReadonlyArray<Session>;
  readonly infos: Readonly<Record<SessionId, SessionStageInfo>>;
  readonly requests: ReadonlyArray<PullRequestState | null>;
  readonly mounts: ReadonlyArray<ReadonlyArray<SessionProjectMount>>;
};

const OPEN_GROUPS = new Set(['draft', 'reviewable', 'reviewed', 'queued']);

const NO_WORK: ProjectWork = { sessions: 0, pullRequests: 0 };

export const overviewWorkOf = ({ sessions, infos, requests, mounts }: Params): OverviewWork => {
  const pullRequests: OverviewPullRequest[] = [];
  const byProject: Record<ProjectId, ProjectWork> = {};
  sessions.forEach((session, index) => {
    const info = infos[session.id];
    if (info === undefined || info.stage === 'done') {
      return;
    }
    const sessionMounts = mounts[index] ?? [];
    const request = requests[index] ?? null;
    const openRequest =
      request !== null && OPEN_GROUPS.has(pullRequestGroupOf({ pr: request })) ? request : null;
    const projectIds = [...new Set(sessionMounts.map((mount) => mount.projectId))];
    for (const projectId of projectIds) {
      const known = byProject[projectId] ?? NO_WORK;
      byProject[projectId] = {
        sessions: known.sessions + 1,
        pullRequests: known.pullRequests + (openRequest === null ? 0 : 1),
      };
    }
    if (openRequest === null) {
      return;
    }
    pullRequests.push({
      sessionId: session.id,
      number: openRequest.number,
      title: openRequest.title,
      repo: projectLineOf({ mounts: sessionMounts }),
      word: pullRequestWordOf({ pr: openRequest }),
      updatedAt: openRequest.updatedAt,
    });
  });
  pullRequests.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  return { pullRequests, byProject };
};
