import type {
  IsoDateTime,
  OverrideSettings,
  Project,
  ProjectId,
  Workspace,
  WorkspaceId,
} from '@goodboy/types';
import {
  describeProjectAdoption,
  findProjectByRootPath,
  getWorkspaceById,
  insertWorkspaceWithProjects,
  reconnectProject,
  updateProjectIdentity,
} from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { repoIdentity, validateGitRepo } from '../../../shared/lib/repo';
import { prepareLinkedFolder } from '../file-versions/prepareLinkedFolder';
import { readStartingPlace } from '../folder-purpose/readStartingPlace';
import type { StartingPlace } from '../folder-purpose/startingPlaceOf';
import { startingValuesOf } from '../folder-purpose/startingValuesOf';
import { storeStartingValues } from '../folder-purpose/storeStartingValues';
import type { GetFn, SetFn } from './types';
import { baseNameOf } from '../../../shared/utils/nativePath/baseNameOf';
import { folderRefusalLineOf } from '../../../shared/lib/folderRefusalLineOf';

export type ProjectAttachConflict = {
  readonly project: Project;
  readonly sourceWorkspace: Workspace;
  readonly sessionCount: number;
  readonly isShell: boolean;
};

export type AddProjectResult =
  | { readonly kind: 'linked'; readonly project: Project }
  | { readonly kind: 'conflict'; readonly conflict: ProjectAttachConflict };

type Input = {
  readonly workspaceId: WorkspaceId;
  readonly rootPath: string;
  readonly name?: string;
  readonly requireRepo?: boolean;
};

const EMPTY_OVERRIDES: OverrideSettings = {
  defaultProviderId: null,
  defaultBranchPrefix: null,
  defaultVerbosity: null,
  providerBindings: null,
  taskModels: null,
  roleModels: null,
  parallelAgents: null,
  providerPool: null,
  attributionFooter: null,
  replyVoice: null,
  replyStyleNote: null,
  replyTemplateFixed: null,
  replyTemplateNoChange: null,
  resolveOnGithub: null,
  resolveCommitStyle: null,
  afterMerge: null,
  defaultBranchTemplate: null,
};

const PLAIN_FOLDER: StartingPlace = { kind: 'folder', gitChoice: null };

type BuildConflictParams = {
  readonly get: GetFn;
  readonly project: Project;
};

export const buildAttachConflict = async ({
  get,
  project,
}: BuildConflictParams): Promise<ProjectAttachConflict> => {
  const sourceWorkspace =
    get().workspaces.find((workspace) => workspace.id === project.workspaceId) ??
    (await getWorkspaceById({ db: tauriDatabase, id: project.workspaceId }));
  if (sourceWorkspace === null || sourceWorkspace === undefined) {
    throw new Error(`workspace not found: ${project.workspaceId}`);
  }
  const info = await describeProjectAdoption({ db: tauriDatabase, projectId: project.id });
  return {
    project,
    sourceWorkspace,
    sessionCount: info?.sessionCount ?? 0,
    isShell: info?.isShell ?? false,
  };
};

export const addProject = (set: SetFn, get: GetFn) => {
  return async ({
    workspaceId,
    rootPath,
    name,
    requireRepo = false,
  }: Input): Promise<AddProjectResult> => {
    if (get().workspaces.every((workspace) => workspace.id !== workspaceId)) {
      throw new Error(`workspace not found: ${workspaceId}`);
    }
    const check = await validateGitRepo(rootPath);
    const refusal = folderRefusalLineOf({ code: check.errorKind });
    if (refusal !== null) {
      throw new Error(refusal);
    }
    const isRepo = check.isRepo && check.rootPath != null && check.rootPath !== '';
    if (requireRepo && !isRepo) {
      throw new Error(
        `No git repository at ${rootPath}. Pick a folder with a .git directory, or use Start a new one in New workspace to begin one.`,
      );
    }
    const resolvedRoot = isRepo ? check.rootPath : check.resolvedPath;
    if (resolvedRoot == null || resolvedRoot === '') {
      throw new Error(check.error ?? 'folder not found');
    }
    const identity = isRepo ? await repoIdentity({ path: resolvedRoot }).catch(() => null) : null;
    const existing = await findProjectByRootPath({ db: tauriDatabase, rootPath: resolvedRoot });
    if (existing !== null) {
      if (existing.workspaceId !== workspaceId) {
        const conflict = await buildAttachConflict({ get, project: existing });
        return { kind: 'conflict', conflict };
      }
      if (existing.disconnectedAt !== undefined) {
        const at = new Date().toISOString() as IsoDateTime;
        await reconnectProject({ db: tauriDatabase, id: existing.id, at });
        if (identity !== null) {
          await updateProjectIdentity({
            db: tauriDatabase,
            projectId: existing.id,
            rootCommit: identity.rootCommits[0] ?? null,
            remoteUrl: identity.remoteUrl,
            checkedAt: at,
          });
        }
        const reconnected: Project = {
          ...existing,
          ...(identity?.rootCommits[0] === undefined
            ? {}
            : { rootCommit: identity.rootCommits[0] }),
          ...(identity?.remoteUrl === null || identity?.remoteUrl === undefined
            ? {}
            : { remoteUrl: identity.remoteUrl }),
          updatedAt: at,
          lastAccessedAt: at,
          disconnectedAt: undefined,
        };
        set((state) => ({
          projects: [
            ...state.projects.filter((project) => project.id !== existing.id),
            reconnected,
          ],
        }));
        prepareLinkedFolder({ get, project: reconnected });
        return { kind: 'linked', project: reconnected };
      }
      throw new Error(`${existing.name} is already linked to this workspace`);
    }
    const place = isRepo ? await readStartingPlace({ path: resolvedRoot }) : PLAIN_FOLDER;
    const purpose = isRepo && place.kind === 'folder' ? 'code' : null;
    const projectName = name?.trim() || baseNameOf({ path: resolvedRoot }) || 'project';
    const now = new Date().toISOString() as IsoDateTime;
    const project: Project = {
      id: crypto.randomUUID() as ProjectId,
      workspaceId,
      name: projectName,
      rootPath: resolvedRoot,
      kind: place.kind,
      baseBranch: null,
      overrides: EMPTY_OVERRIDES,
      createdAt: now,
      updatedAt: now,
      lastAccessedAt: now,
      ...(identity?.rootCommits[0] === undefined ? {} : { rootCommit: identity.rootCommits[0] }),
      ...(identity?.remoteUrl === null || identity?.remoteUrl === undefined
        ? {}
        : { remoteUrl: identity.remoteUrl }),
      ...(identity === null ? {} : { identityCheckedAt: now }),
    };
    const values = { projectId: project.id, gitChoice: place.gitChoice, purpose } as const;
    await insertWorkspaceWithProjects({
      db: tauriDatabase,
      workspace: null,
      projects: [project],
      settings: [],
      projectValues: startingValuesOf(values),
    });
    set((state) => ({ projects: [...state.projects, project] }));
    storeStartingValues({ set, ...values });
    prepareLinkedFolder({ get, project });
    return { kind: 'linked', project };
  };
};
