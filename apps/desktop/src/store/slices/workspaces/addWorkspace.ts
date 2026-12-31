import {
  NEW_WORKSPACE_PERMISSION_MODE,
  type ClaudePermissionMode,
  type IsoDateTime,
  type OverrideSettings,
  type Project,
  type ProjectId,
  type Workspace,
  type WorkspaceId,
} from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { seedWorkflowLibrary } from '@goodboy/core/workflows';
import {
  findProjectByRootPath,
  getWorkspaceById,
  insertWorkspaceWithProjects,
  listAllProjectsForWorkspace,
  reconnectWorkspaceAndProjects,
  updateProjectIdentity,
} from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { repoIdentity, validateGitRepo } from '../../../shared/lib/repo';
import { invokeWorkflowList } from '../../../features/workflows/workflows';
import { nameFromFolder } from '../../../shared/utils/nameFromFolder';
import { readStartingPlace } from '../folder-purpose/readStartingPlace';
import type { StartingPlace } from '../folder-purpose/startingPlaceOf';
import { startingValuesOf } from '../folder-purpose/startingValuesOf';
import { storeStartingValues } from '../folder-purpose/storeStartingValues';
import { folderName } from '../terminal/terminalOwner';
import { carryAnswers } from './carryAnswers';
import { lastUsedWorkspaceOf } from './lastUsedWorkspaceOf';
import { workspaceSlug } from './slug';
import type { GetFn, SetFn } from './types';
import { folderRefusalLineOf } from '../../../shared/lib/folderRefusalLineOf';

type Input = {
  readonly rootPath: string;
  readonly name?: string;
  readonly defaultPermissionMode?: ClaudePermissionMode;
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

export const addWorkspace = (set: SetFn, get: GetFn) => {
  return async ({
    rootPath,
    name,
    defaultPermissionMode = NEW_WORKSPACE_PERMISSION_MODE,
  }: Input): Promise<Workspace> => {
    const check = await validateGitRepo(rootPath);
    const refusal = folderRefusalLineOf({ code: check.errorKind });
    if (refusal !== null) {
      throw new Error(refusal);
    }
    const isRepo = check.isRepo && check.rootPath != null && check.rootPath !== '';
    const resolvedRoot = isRepo ? check.rootPath : check.resolvedPath;
    if (resolvedRoot == null || resolvedRoot === '') {
      throw new Error(check.error ?? 'folder not found');
    }
    const identity = isRepo ? await repoIdentity({ path: resolvedRoot }).catch(() => null) : null;

    const existingProject = await findProjectByRootPath({
      db: tauriDatabase,
      rootPath: resolvedRoot,
    });
    if (existingProject != null) {
      const owningWorkspace = await getWorkspaceById({
        db: tauriDatabase,
        id: existingProject.workspaceId,
      });
      if (owningWorkspace === null || owningWorkspace.disconnectedAt === undefined) {
        const owner =
          get().workspaces.find((workspace) => workspace.id === existingProject.workspaceId) ??
          owningWorkspace;
        throw new Error(
          `${existingProject.name} is already linked in ${owner?.name ?? 'another workspace'}`,
        );
      }
      const now = new Date().toISOString() as IsoDateTime;
      const siblingProjects = await listAllProjectsForWorkspace({
        db: tauriDatabase,
        workspaceId: owningWorkspace.id,
      });
      await reconnectWorkspaceAndProjects({
        db: tauriDatabase,
        id: owningWorkspace.id,
        projectIds: siblingProjects.map((project) => project.id),
        at: now,
      });
      if (identity !== null) {
        await updateProjectIdentity({
          db: tauriDatabase,
          projectId: existingProject.id,
          rootCommit: identity.rootCommits[0] ?? null,
          remoteUrl: identity.remoteUrl,
          checkedAt: now,
        });
      }
      const workspace: Workspace = {
        ...owningWorkspace,
        disconnectedAt: undefined,
        updatedAt: now,
        lastAccessedAt: now,
      };
      const reconnectedProjects: ReadonlyArray<Project> = siblingProjects.map((project) => ({
        ...project,
        ...(project.id !== existingProject.id || identity?.rootCommits[0] === undefined
          ? {}
          : { rootCommit: identity.rootCommits[0] }),
        ...(project.id !== existingProject.id || identity?.remoteUrl === null || identity === null
          ? {}
          : { remoteUrl: identity.remoteUrl }),
        ...(project.id !== existingProject.id || identity === null
          ? {}
          : { identityCheckedAt: now }),
        disconnectedAt: undefined,
        updatedAt: now,
        lastAccessedAt: now,
      }));
      set((state) => ({
        workspaces: [workspace, ...state.workspaces.filter((item) => item.id !== workspace.id)],
        projects: [
          ...reconnectedProjects,
          ...state.projects.filter(
            (item) => !reconnectedProjects.some((reconnected) => reconnected.id === item.id),
          ),
        ],
      }));
      return workspace;
    }

    const place = isRepo ? await readStartingPlace({ path: resolvedRoot }) : PLAIN_FOLDER;
    const lastUsed = lastUsedWorkspaceOf({ workspaces: get().workspaces });
    const typedName = name?.trim() ?? '';
    const workspaceName = typedName === '' ? nameFromFolder({ path: resolvedRoot }) : typedName;
    const projectName = folderName({ path: resolvedRoot }) ?? workspaceName;
    const now = new Date().toISOString() as IsoDateTime;
    const workspaceId = crypto.randomUUID() as WorkspaceId;
    const workspace: Workspace = {
      id: workspaceId,
      name: workspaceName,
      slug: workspaceSlug({ name: workspaceName, id: workspaceId }),
      overrides: EMPTY_OVERRIDES,
      defaultPermissionMode,
      createdAt: now,
      updatedAt: now,
      lastAccessedAt: now,
    };
    const project: Project = {
      id: crypto.randomUUID() as ProjectId,
      workspaceId,
      name: projectName,
      rootPath: resolvedRoot,
      kind: place.kind,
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
    const values = {
      projectId: project.id,
      gitChoice: place.gitChoice,
      purpose: isRepo && place.kind === 'folder' ? 'code' : null,
    } as const;
    try {
      await insertWorkspaceWithProjects({
        db: tauriDatabase,
        workspace,
        projects: [project],
        settings: [],
        projectValues: startingValuesOf(values),
      });
    } catch (error) {
      const message = formatError(error);
      if (message.toLowerCase().includes('unique')) {
        throw new Error(`workspace already exists at ${resolvedRoot}`);
      }
      throw new Error(`failed to register workspace: ${message}`);
    }
    set((state) => ({
      workspaces: [workspace, ...state.workspaces],
      projects: [project, ...state.projects],
    }));
    storeStartingValues({ set, ...values });
    await carryAnswers({ get, from: lastUsed, to: workspace.id });

    await seedWorkflowLibrary({ db: tauriDatabase }, workspace.id).catch(() => undefined);
    const templates = await invokeWorkflowList(workspace.id).catch(() => []);
    set((state) => ({ phaseTemplates: { ...state.phaseTemplates, [workspace.id]: templates } }));

    return workspace;
  };
};
