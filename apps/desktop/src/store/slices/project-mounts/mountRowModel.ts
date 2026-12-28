import { projectKindOf } from '../projects/projectKindOf';
import type {
  MountBranchObservation,
  MountId,
  MountPullRequestIdentity,
  MountPullRequestProvider,
  PrSeriesView,
  ProjectId,
  PullRequestChecks,
  PullRequestState,
  PullRequestStateKind,
  SessionId,
  SessionMountView,
  SessionProjectMount,
  WorkspaceId,
} from '@goodboy/types';
import { bitbucketPrStateKind } from '@goodboy/core/review-source';
import { mapMrToPullRequestState } from '../../../features/integrations/gitlab/mapMrToPullRequestState';
import type { AppState } from '../../types';
import { bitbucketMountOf, gitlabMountOf } from '../mount-request/requestOf';
import { projectById } from '../projects/projectIndex';
import { branchLinkOf } from './workRecord/branchLinkOf';
import { storedRequestOf } from './workRecord/storedRequestOf';

export type MountRequestState = Pick<AppState, 'mountGithub' | 'mountRequests'>;

export type MountRowState = MountRequestState &
  Pick<
    AppState,
    'projects' | 'sessionMounts' | 'sessionProjectMounts' | 'mountBranchObservations' | 'prSeries'
  > &
  Partial<Pick<AppState, 'mountPrLinks'>>;

export type MountRequestView = Readonly<{
  provider: MountPullRequestProvider;
  identity: MountPullRequestIdentity | null;
  number: number;
  state: PullRequestStateKind;
  isDraft: boolean;
  checks: PullRequestChecks;
  reviewDecision: PullRequestState['reviewDecision'];
  isMergeable?: boolean | null;
  isHeldByThreads?: boolean;
  isChecksAbsent?: boolean;
  isReviewOptional?: boolean;
  url: string;
  title: string;
  label: string;
  mergedHeadSha?: string | null;
  headSha?: string | null;
}>;

type MountSeriesPosition = Readonly<{
  seriesId: string;
  name: string;
  position: number;
  plannedCount: number | null;
  label: string;
}>;

export type MountRowView = Readonly<{
  mountId: MountId;
  projectId: ProjectId;
  projectName: string;
  projectKind: 'repo' | 'folder';
  mountName: string;
  branch: string;
  baseBranch: string | null;
  worktreePath: string | null;
  lastWorktreePath: string | null;
  repoRoot: string;
  isAttached: boolean;
  isMainCheckout: boolean;
  isOnDisk: boolean;
  isBranchAdopted?: boolean;
  revision: number;
  parallelIndex: number;
  request: MountRequestView | null;
  series: MountSeriesPosition | null;
  observation: MountBranchObservation | null;
  observedBranchHolder: MountBranchHolder | null;
  isFinished: boolean;
}>;

export type MountBranchHolder = Readonly<{
  mountId: MountId | null;
  label: string | null;
}>;

export type MountProjectGroup = Readonly<{
  projectId: ProjectId;
  projectName: string;
  projectKind: 'repo' | 'folder';
  workspaceId: WorkspaceId | null;
  rows: ReadonlyArray<MountRowView>;
  finishedRows: ReadonlyArray<MountRowView>;
  seriesName: string | null;
}>;

type SessionParams = {
  readonly state: MountRowState;
  readonly sessionId: SessionId;
};

type RequestParams = {
  readonly state: MountRequestState;
  readonly mountId: MountId;
};

type TerminalParams = {
  readonly state: PullRequestStateKind;
};

type CompletedParams = {
  readonly request: MountRequestView | null;
};

type SeriesParams = {
  readonly series: ReadonlyArray<PrSeriesView>;
  readonly mountId: MountId;
  readonly projectId: ProjectId;
  readonly branch: string;
};

const isTerminal = ({ state }: TerminalParams): boolean => state === 'merged' || state === 'closed';

type MergedHeadParams = {
  readonly state: PullRequestStateKind;
  readonly sha: string | null | undefined;
};

const mergedHeadOf = ({ state, sha }: MergedHeadParams): string | null =>
  state === 'merged' && sha != null && sha !== '' ? sha : null;

export const mountRequestOf = ({ state, mountId }: RequestParams): MountRequestView | null => {
  const github = (state.mountGithub ?? {})[mountId];
  const githubPr = github?.pr ?? null;
  if (githubPr !== null) {
    return {
      provider: 'github',
      identity:
        github?.repository == null || github.host == null
          ? null
          : {
              provider: 'github',
              host: github.host,
              repoSlug: github.repository,
              prNumber: githubPr.number,
            },
      number: githubPr.number,
      state: githubPr.state,
      isDraft: githubPr.isDraft,
      checks: githubPr.checks ?? null,
      reviewDecision: githubPr.reviewDecision ?? null,
      isMergeable: githubPr.mergeable ?? null,
      isChecksAbsent: githubPr.checks == null && githubPr.checksUnknown !== true,
      isReviewOptional: githubPr.reviewDecision == null && githubPr.hasReviewRequests === false,
      url: githubPr.url,
      title: githubPr.title,
      label: `PR #${githubPr.number}`,
      mergedHeadSha: mergedHeadOf({ state: githubPr.state, sha: githubPr.headSha }),
      headSha: githubPr.headSha ?? null,
    };
  }
  const gitlab = gitlabMountOf({ state, mountId });
  const mapped = mapMrToPullRequestState({
    mr: gitlab?.mr ?? null,
    approvals: gitlab?.approvals ?? null,
  });
  if (mapped !== null) {
    return {
      provider: 'gitlab',
      identity:
        gitlab?.projectPath == null || gitlab.host == null
          ? null
          : {
              provider: 'gitlab',
              host: gitlab.host,
              repoSlug: gitlab.projectPath,
              prNumber: mapped.number,
            },
      number: mapped.number,
      state: mapped.state,
      isDraft: mapped.isDraft,
      checks: mapped.checks,
      reviewDecision: mapped.reviewDecision,
      isHeldByThreads: mapped.isHeldByThreads === true,
      isChecksAbsent: (gitlab?.mr?.headPipeline ?? null) === null,
      isReviewOptional: mapped.reviewDecision === null && gitlab?.approvals != null,
      url: mapped.url,
      title: mapped.title,
      label: `MR !${mapped.number}`,
      mergedHeadSha: mergedHeadOf({ state: mapped.state, sha: gitlab?.mr?.sha }),
      headSha: gitlab?.mr?.sha ?? null,
    };
  }
  const bitbucket = bitbucketMountOf({ state, mountId });
  const bitbucketPr = bitbucket?.pr ?? null;
  if (bitbucketPr === null || bitbucketPr === undefined) {
    return null;
  }
  const bitbucketState = bitbucketPrStateKind({
    state: bitbucketPr.state,
    requestState: bitbucketPr.requestState,
  });
  return {
    provider: 'bitbucket',
    identity:
      bitbucket?.repository == null || bitbucket.host == null
        ? null
        : {
            provider: 'bitbucket',
            host: bitbucket.host,
            repoSlug: bitbucket.repository,
            prNumber: bitbucketPr.id,
          },
    number: bitbucketPr.id,
    state: bitbucketState,
    isDraft: false,
    checks: bitbucket?.checks ?? null,
    reviewDecision: bitbucket?.reviewDecision ?? null,
    isReviewOptional: bitbucketState === 'open' && (bitbucket?.reviewDecision ?? null) === null,
    url: bitbucketPr.webUrl ?? '',
    title: bitbucketPr.title,
    label: `PR #${bitbucketPr.id}`,
    mergedHeadSha: mergedHeadOf({ state: bitbucketState, sha: bitbucketPr.sourceCommit }),
    headSha: bitbucketPr.sourceCommit ?? null,
  };
};

const isCompletedRequest = ({ request }: CompletedParams): boolean =>
  request !== null && isTerminal({ state: request.state });

export const isMountCompleted = ({ state, mountId }: RequestParams): boolean =>
  isCompletedRequest({ request: mountRequestOf({ state, mountId }) });

export const isMountRequestMerged = ({ state, mountId }: RequestParams): boolean =>
  mountRequestOf({ state, mountId })?.state === 'merged';

export const isOpenRequest = ({ request }: CompletedParams): boolean =>
  request !== null && !isTerminal({ state: request.state });

const seriesPositionOf = ({
  series,
  mountId,
  projectId,
  branch,
}: SeriesParams): MountSeriesPosition | null => {
  for (const view of series) {
    const member = view.members.find(
      (candidate) =>
        candidate.status !== 'omitted' &&
        (candidate.mountId === mountId ||
          (view.projectId === projectId && branch !== '' && candidate.branch === branch)),
    );
    if (member === undefined) {
      continue;
    }
    return {
      seriesId: view.id,
      name: view.name,
      position: member.ordinal,
      plannedCount: view.plannedCount,
      label: member.label,
    };
  }
  return null;
};

type HolderParams = {
  readonly row: MountRowView;
  readonly rows: ReadonlyArray<MountRowView>;
};

const holderLabelOf = ({ row }: Pick<HolderParams, 'row'>): string | null =>
  row.request?.label ?? (row.series === null ? null : `part ${row.series.label}`);

const withObservedBranchHolder = ({ row, rows }: HolderParams): MountRowView => {
  const observed = row.observation?.observedBranch ?? null;
  if (observed === null) {
    return row;
  }
  const holder = rows.find(
    (candidate) =>
      candidate.mountId !== row.mountId &&
      candidate.worktreePath !== null &&
      candidate.repoRoot === row.repoRoot &&
      candidate.branch === observed,
  );
  if (holder === undefined) {
    return row;
  }
  return {
    ...row,
    observedBranchHolder: { mountId: holder.mountId, label: holderLabelOf({ row: holder }) },
  };
};

const byDeclaredOrder = (left: MountRowView, right: MountRowView): number => {
  const leftPosition = left.series?.position ?? Number.MAX_SAFE_INTEGER;
  const rightPosition = right.series?.position ?? Number.MAX_SAFE_INTEGER;
  if (leftPosition !== rightPosition) {
    return leftPosition - rightPosition;
  }
  return left.parallelIndex - right.parallelIndex;
};

type FallbackParams = {
  readonly mounts: ReadonlyArray<SessionProjectMount>;
  readonly sessionId: SessionId;
};

export const viewsFromProjectMounts = ({
  mounts,
  sessionId,
}: FallbackParams): ReadonlyArray<SessionMountView> =>
  mounts.flatMap((mount) => {
    const mountId = mount.mountId;
    if (mountId === undefined) {
      return [];
    }
    return [
      {
        id: mountId,
        sessionId,
        projectId: mount.projectId,
        worktreePath: mount.worktreePath,
        lastWorktreePath: mount.lastWorktreePath ?? null,
        branch: mount.branch,
        baseBranch: mount.baseBranch ?? null,
        parallelIndex: mount.parallelIndex ?? 0,
        mountName: mount.mountName,
        repoSlug: null,
        repoRoot: mount.repoRoot,
        isAttached: true,
        diskState: mount.diskState ?? 'unchecked',
        revision: mount.revision ?? 0,
        createdAt: '' as SessionMountView['createdAt'],
        updatedAt: '' as SessionMountView['updatedAt'],
      },
    ];
  });

export const sessionMountViews = ({
  state,
  sessionId,
}: {
  readonly state: Pick<MountRowState, 'sessionMounts' | 'sessionProjectMounts'>;
  readonly sessionId: SessionId;
}): ReadonlyArray<SessionMountView> =>
  state.sessionMounts?.[sessionId] ??
  viewsFromProjectMounts({ mounts: state.sessionProjectMounts?.[sessionId] ?? [], sessionId });

export const buildMountRows = ({
  state,
  sessionId,
}: SessionParams): ReadonlyArray<MountProjectGroup> => {
  const views = sessionMountViews({ state, sessionId });
  const observations = state.mountBranchObservations?.[sessionId] ?? [];
  const series = state.prSeries?.[sessionId] ?? [];
  const order: Array<ProjectId> = [];
  const grouped = new Map<ProjectId, Array<MountRowView>>();
  for (const view of views) {
    const project = projectById(state.projects, view.projectId);
    const storedLink = branchLinkOf({ links: state.mountPrLinks, view });
    const request =
      mountRequestOf({ state, mountId: view.id }) ??
      (storedLink === null ? null : storedRequestOf({ link: storedLink }));
    const isOnDisk = view.diskState !== 'missing' && view.diskState !== 'removed';
    const row: MountRowView = {
      mountId: view.id,
      projectId: view.projectId,
      projectName: project?.name ?? view.mountName,
      projectKind: projectKindOf({ project }),
      mountName: view.mountName,
      branch: view.branch,
      baseBranch: view.baseBranch,
      worktreePath: view.worktreePath,
      lastWorktreePath: view.lastWorktreePath,
      repoRoot: view.repoRoot,
      isAttached: view.isAttached && view.worktreePath !== null,
      isMainCheckout: view.worktreePath !== null && view.worktreePath === view.repoRoot,
      isOnDisk,
      isBranchAdopted: view.branchOrigin === 'adopted',
      revision: view.revision,
      parallelIndex: view.parallelIndex,
      request,
      series: seriesPositionOf({
        series,
        mountId: view.id,
        projectId: view.projectId,
        branch: view.branch,
      }),
      observation: observations.find((candidate) => candidate.mountId === view.id) ?? null,
      observedBranchHolder: null,
      isFinished: isCompletedRequest({ request }),
    };
    if (!grouped.has(view.projectId)) {
      order.push(view.projectId);
      grouped.set(view.projectId, []);
    }
    grouped.get(view.projectId)?.push(row);
  }
  return order.flatMap((projectId) => {
    const projectRows = grouped.get(projectId) ?? [];
    const rows = projectRows.map((row) => withObservedBranchHolder({ row, rows: projectRows }));
    const head = rows[0];
    if (head === undefined) {
      return [];
    }
    const project = projectById(state.projects, projectId);
    return [
      {
        projectId,
        projectName: head.projectName,
        projectKind: head.projectKind,
        workspaceId: project?.workspaceId ?? null,
        rows: [...rows.filter((row) => !row.isFinished)].sort(byDeclaredOrder),
        finishedRows: [...rows.filter((row) => row.isFinished)].sort(byDeclaredOrder),
        seriesName: series.find((view) => view.projectId === projectId)?.name ?? null,
      },
    ];
  });
};
