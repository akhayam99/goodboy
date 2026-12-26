import {
  NEW_WORKSPACE_PERMISSION_MODE,
  type ClaudePermissionMode,
  type IsoDateTime,
  type OverrideSettings,
  type Workspace,
  type WorkspaceId,
} from '@goodboy/types';
import { seedWorkflowLibrary } from '@goodboy/core/workflows';
import { insertWorkspace } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { invokeWorkflowList } from '../../../features/workflows/workflows';
import { carryAnswers } from './carryAnswers';
import { lastUsedWorkspaceOf } from './lastUsedWorkspaceOf';
import { workspaceSlug } from './slug';
import type { GetFn, SetFn } from './types';

type Input = {
  readonly name: string;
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

export const createWorkspace = (set: SetFn, get: GetFn) => {
  return async ({
    name,
    defaultPermissionMode = NEW_WORKSPACE_PERMISSION_MODE,
  }: Input): Promise<Workspace> => {
    const trimmed = name.trim();
    if (trimmed === '') {
      throw new Error('workspace name is required');
    }
    const lastUsed = lastUsedWorkspaceOf({ workspaces: get().workspaces });
    const now = new Date().toISOString() as IsoDateTime;
    const workspaceId = crypto.randomUUID() as WorkspaceId;
    const workspace: Workspace = {
      id: workspaceId,
      name: trimmed,
      slug: workspaceSlug({ name: trimmed, id: workspaceId }),
      overrides: EMPTY_OVERRIDES,
      defaultPermissionMode,
      createdAt: now,
      updatedAt: now,
      lastAccessedAt: now,
    };
    await insertWorkspace({ db: tauriDatabase, workspace });
    set((state) => ({ workspaces: [workspace, ...state.workspaces] }));
    await carryAnswers({ get, from: lastUsed, to: workspace.id });

    await seedWorkflowLibrary({ db: tauriDatabase }, workspace.id).catch(() => undefined);
    const templates = await invokeWorkflowList(workspace.id).catch(() => []);
    set((state) => ({ phaseTemplates: { ...state.phaseTemplates, [workspace.id]: templates } }));

    return workspace;
  };
};
