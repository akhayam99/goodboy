import { availableBranchName, slugify } from '@goodboy/core/slug';
import type { MountId, Project, ProjectId, SessionId } from '@goodboy/types';
import { mountDirName } from '../project-mounts/mountDirName';
import { joinPath } from '../../../shared/utils/nativePath/joinPath';
import { worktreesParentOf } from '../../../features/worktree/worktreesParentOf';
import { branchIdentifiersOf } from '../../../features/integrations/slack/branchIdentifiersOf';
import { branchNamingSettings } from './branchNamingSettings';
import { branchLeaf } from './branchLeaf';
import { branchNamedInGoal, type GoalBranchMatch } from './branchNamedInGoal';
import { materializationSeedFor } from './materializationSeeds';
import { sessionBranchNaming, type BranchNaming } from './sessionBranchNaming';
import type { AppStore } from '../../store';
import { outsideGoalOfSlots } from '../../runtime/outsideText/outsideGoalOfSlots';
import { ownGoalOf } from '../../runtime/outsideText/ownGoalOf';
import { sessionById } from './sessionIndex';
import { projectById } from '../projects/projectIndex';

export type MountPlanState = Pick<
  AppStore,
  | 'sessions'
  | 'archivedSessions'
  | 'projects'
  | 'workspaceOverrides'
  | 'githubStatus'
  | 'githubWorkspaceStatus'
  | 'sessionWorktreeRecords'
  | 'sessionProjectMounts'
  | 'sessionExternalTasks'
  | 'sessionSlots'
>;

export type MountPlan = {
  readonly project: Project;
  readonly mountId: MountId;
  readonly naming: BranchNaming;
  readonly slug: string;
  readonly branch: string | null;
  readonly adoptedBranch: string | null;
  readonly isAdoptedFromGoal: boolean;
  readonly goalBranches: ReadonlyArray<string>;
  readonly baseBranch: string | null;
  readonly targetPath: string;
  readonly takenBranches: ReadonlyArray<string>;
};

type Params = {
  readonly state: MountPlanState;
  readonly sessionId: SessionId;
  readonly projectId: ProjectId;
  readonly mountId: MountId;
  readonly taskIdentifiers?: ReadonlyArray<string>;
  readonly repoBranches?: ReadonlyArray<string>;
  readonly knownBranches?: ReadonlyArray<string>;
  readonly dirName?: string;
  readonly parentDir?: string;
};

type PathParams = Pick<Params, 'dirName' | 'mountId' | 'parentDir'> & {
  readonly project: Project;
};

const targetPathFor = ({ project, mountId, dirName, parentDir }: PathParams): string => {
  if (project.kind !== 'repo') {
    return project.rootPath;
  }
  return joinPath({
    base: parentDir ?? worktreesParentOf({ rootPath: project.rootPath }),
    parts: [dirName ?? mountDirName({ mountId })],
  });
};

export const mountPlan = ({
  state,
  sessionId,
  projectId,
  mountId,
  taskIdentifiers,
  repoBranches = [],
  knownBranches,
  dirName,
  parentDir,
}: Params): MountPlan | null => {
  const session =
    sessionById(state.sessions, sessionId) ??
    Object.values(state.archivedSessions)
      .flat()
      .find((candidate) => candidate.id === sessionId);
  if (session === undefined) {
    return null;
  }
  const project = projectById(state.projects, projectId);
  if (project === undefined || project.workspaceId !== session.workspaceId) {
    return null;
  }
  const seed = materializationSeedFor({ sessionId });
  const settings = branchNamingSettings({ state, workspaceId: session.workspaceId, project });
  const liveSessionIds: ReadonlySet<string> = new Set(
    state.sessions
      .filter(
        (candidate) => candidate.workspaceId === session.workspaceId && candidate.id !== sessionId,
      )
      .map((candidate) => candidate.id),
  );
  const recordBranches = Object.entries(state.sessionWorktreeRecords ?? {}).flatMap(
    ([candidateId, records]) =>
      liveSessionIds.has(candidateId) ? records.map((record) => record.branch) : [],
  );
  const mountBranches = Object.entries(state.sessionProjectMounts).flatMap(
    ([candidateId, mounts]) =>
      liveSessionIds.has(candidateId) ? mounts.map((mount) => mount.branch) : [],
  );
  const takenBranches = [...recordBranches, ...mountBranches].filter((branch) => branch !== '');
  const linkedTasks = state.sessionExternalTasks[sessionId] ?? [];
  const storedIdentifiers = branchIdentifiersOf({ tasks: linkedTasks });
  const named = sessionBranchNaming({
    template: settings.template,
    prefix: seed?.branchPrefix ?? settings.prefix,
    user: settings.user,
    goal: session.goal,
    ...(seed?.sessionSlug !== undefined ? { explicitSlug: seed.sessionSlug } : {}),
    taskIdentifiers: storedIdentifiers.length > 0 ? storedIdentifiers : (taskIdentifiers ?? []),
  });
  const fallbackSlug = `session-${sessionId.slice(0, 8)}`;
  const namedSlug = slugify({ input: named.values.slug ?? '', fallback: '' });
  const naming: BranchNaming =
    namedSlug === '' && named.values['task-id'] === undefined
      ? { ...named, values: { ...named.values, slug: fallbackSlug } }
      : named;
  const hasRepoMount = (state.sessionProjectMounts[sessionId] ?? []).some(
    (mount) => mount.branch !== '',
  );
  const goalMatch: GoalBranchMatch =
    project.kind === 'repo' &&
    seed?.existingBranch === undefined &&
    seed?.isGoalBranchIgnored !== true &&
    !hasRepoMount
      ? branchNamedInGoal({
          goal: ownGoalOf({
            goal: session.goal,
            outside: outsideGoalOfSlots({ slots: state.sessionSlots[sessionId] ?? [] }),
            hasLinkedTask: linkedTasks.length > 0,
          }),
          branches: knownBranches ?? repoBranches,
          baseBranch: project.baseBranch ?? null,
        })
      : { kind: 'none' };
  const goalBranch = goalMatch.kind === 'one' ? goalMatch.branch : null;
  const adoptedBranch = seed?.existingBranch ?? goalBranch;
  const branch =
    project.kind === 'repo' && adoptedBranch === null
      ? availableBranchName({ ...naming, taken: [...takenBranches, ...repoBranches] })
      : null;
  const leaf = slugify({ input: branchLeaf({ branch: branch ?? '' }), fallback: '' });
  const slug = leaf !== '' ? leaf : namedSlug !== '' ? namedSlug : fallbackSlug;
  return {
    project,
    mountId,
    naming,
    slug,
    branch,
    adoptedBranch: project.kind === 'repo' ? adoptedBranch : null,
    isAdoptedFromGoal: goalBranch !== null && adoptedBranch === goalBranch,
    goalBranches: goalMatch.kind === 'many' ? goalMatch.branches : [],
    baseBranch: project.kind === 'repo' ? (project.baseBranch ?? null) : null,
    targetPath: targetPathFor({ project, mountId, dirName, parentDir }),
    takenBranches,
  };
};
