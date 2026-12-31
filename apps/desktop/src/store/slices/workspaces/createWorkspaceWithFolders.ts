import { CHECK_STATE } from '../notifications/errorRecovery';
import {
  brandId,
  NEW_WORKSPACE_PERMISSION_MODE,
  type ClaudePermissionMode,
  type FolderPurpose,
  type IsoDateTime,
  type OverrideSettings,
  type Project,
  type ProjectId,
  type Workspace,
  type WorkspaceId,
} from '@goodboy/types';
import { seedWorkflowLibrary } from '@goodboy/core/workflows';
import {
  describeProjectAdoption,
  findProjectByRootPath,
  getProjectById,
  getWorkspaceById,
  insertWorkspaceWithProjects,
  setWorkspacePermissionDefault,
} from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { invokeWorkflowList } from '../../../features/workflows/workflows';
import { projectById } from '../projects/projectIndex';
import { prepareLinkedFolder } from '../file-versions/prepareLinkedFolder';
import { startingValuesOf } from '../folder-purpose/startingValuesOf';
import { storeStartingValues } from '../folder-purpose/storeStartingValues';
import { refuseAdoptionWhileAgentsRun } from '../projects/refuseAdoptionWhileAgentsRun';
import { nowIso } from '../project-mounts/nowIso';
import { folderName } from '../terminal/terminalOwner';
import { carryAnswers } from './carryAnswers';
import { lastUsedWorkspaceOf } from './lastUsedWorkspaceOf';
import { prepareFolder, type PreparedFolder } from './prepareFolder';
import { removeScratchFolders } from './removeScratchFolders';
import { workspaceSlug } from './slug';
import type { GetFn, SetFn } from './types';

export type NewWorkspaceFolder =
  | {
      readonly kind: 'repository';
      readonly rootPath: string;
      readonly defaultBranch: string | null;
    }
  | { readonly kind: 'plain'; readonly rootPath: string; readonly purpose?: FolderPurpose }
  | { readonly kind: 'git-init'; readonly rootPath: string }
  | { readonly kind: 'scratch'; readonly parentPath: string; readonly name: string };

export type FolderMove = {
  readonly projectId: ProjectId;
  readonly fromWorkspaceId: WorkspaceId;
};

export type CreateWorkspaceWithFoldersParams = {
  readonly workspaceId: WorkspaceId;
  readonly name: string;
  readonly folders: ReadonlyArray<NewWorkspaceFolder>;
  readonly moves: ReadonlyArray<FolderMove>;
  readonly defaultPermissionMode?: ClaudePermissionMode;
};

export type CreatedWorkspace = {
  readonly workspace: Workspace;
  readonly projects: ReadonlyArray<Project>;
  readonly movedSessionCount: number;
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

type CheckMoveParams = {
  readonly get: GetFn;
  readonly move: FolderMove;
};

const checkMove = async ({ get, move }: CheckMoveParams): Promise<void> => {
  const project =
    projectById(get().projects, move.projectId) ??
    (await getProjectById({ db: tauriDatabase, id: move.projectId }));
  if (project === null || project === undefined) {
    throw new Error(`folder not found: ${move.projectId}`);
  }
  if (project.workspaceId !== move.fromWorkspaceId) {
    throw new Error(
      `${project.name} moved to another workspace since you picked it. Pick it again.`,
    );
  }
  const info = await describeProjectAdoption({ db: tauriDatabase, projectId: project.id });
  if (info === null) {
    throw new Error(`folder not found: ${move.projectId}`);
  }
  await refuseAdoptionWhileAgentsRun({ get, project, info });
};

type ExistingRowParams = {
  readonly get: GetFn;
  readonly workspaceId: WorkspaceId;
  readonly rootPath: string;
};

const existingRowFor = async ({
  get,
  workspaceId,
  rootPath,
}: ExistingRowParams): Promise<Project | null> => {
  const existing = await findProjectByRootPath({ db: tauriDatabase, rootPath });
  if (existing === null || existing.workspaceId === workspaceId) {
    return existing;
  }
  const owner =
    get().workspaces.find((workspace) => workspace.id === existing.workspaceId) ??
    (await getWorkspaceById({ db: tauriDatabase, id: existing.workspaceId }));
  throw new Error(
    `${existing.name} is already in ${owner?.name ?? 'another workspace'}. Move it here instead.`,
  );
};

type NewRowParams = {
  readonly workspaceId: WorkspaceId;
  readonly folder: PreparedFolder;
  readonly now: IsoDateTime;
};

const newProjectRow = ({ workspaceId, folder, now }: NewRowParams): Project => ({
  id: brandId<ProjectId>({ value: crypto.randomUUID() }),
  workspaceId,
  name: folderName({ path: folder.rootPath }) ?? folder.rootPath,
  rootPath: folder.rootPath,
  kind: folder.kind,
  baseBranch: folder.baseBranch,
  overrides: EMPTY_OVERRIDES,
  createdAt: now,
  updatedAt: now,
  lastAccessedAt: now,
});

type StartingValues = Parameters<typeof startingValuesOf>[0];

export const createWorkspaceWithFolders = (set: SetFn, get: GetFn) => {
  return async ({
    workspaceId,
    name,
    folders,
    moves,
    defaultPermissionMode,
  }: CreateWorkspaceWithFoldersParams): Promise<CreatedWorkspace> => {
    const trimmedName = name.trim();
    if (trimmedName === '') {
      throw new Error('workspace name is required');
    }
    if (folders.length === 0 && moves.length === 0) {
      throw new Error('pick a folder for the workspace');
    }
    for (const move of moves) {
      await checkMove({ get, move });
    }
    for (const folder of folders) {
      if (folder.kind !== 'scratch') {
        await existingRowFor({ get, workspaceId, rootPath: folder.rootPath });
      }
    }

    const scratchPaths: string[] = [];
    const register = async () => {
      const prepared: PreparedFolder[] = [];
      for (const folder of folders) {
        const ready = await prepareFolder({ folder });
        prepared.push(ready);
        if (folder.kind === 'scratch') {
          scratchPaths.push(ready.rootPath);
        }
      }

      const now = nowIso({});
      const storedWorkspace =
        get().workspaces.find((workspace) => workspace.id === workspaceId) ??
        (await getWorkspaceById({ db: tauriDatabase, id: workspaceId }));
      const lastUsed = lastUsedWorkspaceOf({ workspaces: get().workspaces });
      const isNewWorkspace = storedWorkspace === null || storedWorkspace === undefined;
      const savedWorkspace: Workspace = storedWorkspace ?? {
        id: workspaceId,
        name: trimmedName,
        slug: workspaceSlug({ name: trimmedName, id: workspaceId }),
        overrides: EMPTY_OVERRIDES,
        defaultPermissionMode: defaultPermissionMode ?? NEW_WORKSPACE_PERMISSION_MODE,
        createdAt: now,
        updatedAt: now,
        lastAccessedAt: now,
      };
      const repickedMode =
        defaultPermissionMode === savedWorkspace.defaultPermissionMode
          ? undefined
          : defaultPermissionMode;
      const workspace: Workspace =
        repickedMode === undefined
          ? savedWorkspace
          : { ...savedWorkspace, defaultPermissionMode: repickedMode, updatedAt: now };

      const kept: Project[] = [];
      const inserted: Project[] = [];
      const starting: StartingValues[] = [];
      for (const folder of prepared) {
        if ([...kept, ...inserted].some((row) => row.rootPath === folder.rootPath)) {
          continue;
        }
        const existing = await existingRowFor({ get, workspaceId, rootPath: folder.rootPath });
        if (existing !== null) {
          kept.push(existing);
          continue;
        }
        const project = newProjectRow({ workspaceId, folder, now });
        inserted.push(project);
        starting.push({
          projectId: project.id,
          gitChoice: folder.gitChoice,
          purpose: folder.purpose,
        });
      }

      await insertWorkspaceWithProjects({
        db: tauriDatabase,
        workspace: isNewWorkspace ? workspace : null,
        projects: inserted,
        settings: [],
        projectValues: starting.flatMap((values) => startingValuesOf(values)),
      });

      return { workspace, isNewWorkspace, repickedMode, lastUsed, kept, inserted, starting };
    };
    const { workspace, isNewWorkspace, repickedMode, lastUsed, kept, inserted, starting } =
      await register().catch(async (error: unknown) => {
        await removeScratchFolders({ get, paths: scratchPaths });
        throw error;
      });

    if (repickedMode !== undefined) {
      await setWorkspacePermissionDefault({
        db: tauriDatabase,
        id: workspaceId,
        mode: repickedMode,
      });
    }

    const projects = [...kept, ...inserted];
    const projectIds = new Set<ProjectId>(projects.map((project) => project.id));
    set((state) => ({
      workspaces: [workspace, ...state.workspaces.filter((item) => item.id !== workspaceId)],
      projects: [...projects, ...state.projects.filter((item) => !projectIds.has(item.id))],
    }));
    for (const values of starting) {
      storeStartingValues({ set, ...values });
    }

    for (const project of inserted) {
      prepareLinkedFolder({ get, project });
    }

    if (isNewWorkspace) {
      await carryAnswers({ get, from: lastUsed, to: workspaceId });
      await seedWorkflowLibrary({ db: tauriDatabase }, workspaceId).catch((error: unknown) =>
        get().reportError({
          recovery: CHECK_STATE,
          title: 'Workflows were not added',
          error,
          workspaceId,
        }),
      );
      const templates = await invokeWorkflowList(workspaceId).catch(() => []);
      set((state) => ({ phaseTemplates: { ...state.phaseTemplates, [workspaceId]: templates } }));
    }

    let movedSessionCount = 0;
    for (const move of moves) {
      const result = await get().adoptProject({
        projectId: move.projectId,
        targetWorkspaceId: workspaceId,
      });
      movedSessionCount += result.movedSessionCount;
    }

    return { workspace, projects, movedSessionCount };
  };
};
