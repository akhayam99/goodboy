import {
  brandId,
  type IsoDateTime,
  type MountId,
  type Project,
  type ProjectId,
  type SessionId,
  type SessionProjectMount,
  type WorkspaceId,
} from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { rebasePromptFor } from '../../../features/session/hooks/useRebaseAgent/rebasePromptFor';
import { resumeRebasePromptFor } from '../../../features/session/hooks/useRebaseAgent/resumeRebasePromptFor';
import { buildScopeGuard } from '../project-mounts/scopeGuard';
import { buildIntegrationsGuard } from './integrationsGuard';
import { buildLendGuard } from './lend/lendGuard';

const NOW = brandId<IsoDateTime>({ value: '2026-12-29T09:00:00.000Z' });

const LEDGER: Project = {
  id: brandId<ProjectId>({ value: 'project-ledger' }),
  workspaceId: brandId<WorkspaceId>({ value: 'workspace-acme' }),
  name: 'ledger-core',
  rootPath: '/repos/ledger-core',
  kind: 'repo',
  overrides: {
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
  },
  createdAt: NOW,
  updatedAt: NOW,
};

const NOTES: Project = {
  ...LEDGER,
  id: brandId<ProjectId>({ value: 'project-notes' }),
  name: 'Harborline notes',
  rootPath: '/notes/harborline',
  kind: 'folder',
};

const MOUNT: SessionProjectMount = {
  mountId: brandId<MountId>({ value: 'mount-1' }),
  projectId: LEDGER.id,
  mountName: 'ledger-core',
  worktreePath: '/worktrees/goal/ledger-core',
  repoRoot: '/repos/ledger-core',
  branch: 'acme/feat-retry',
  sessionId: brandId<SessionId>({ value: 'session-1' }),
  lastWorktreePath: null,
  baseBranch: 'main',
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
};

type FileParams = {
  readonly name: string;
  readonly blocks: ReadonlyArray<string>;
};

const expectKept = ({ name, blocks }: FileParams): Promise<void> =>
  expect(`${blocks.join('\n\n---\n\n')}\n`).toMatchFileSnapshot(
    `./__snapshots__/query-call/${name}.txt`,
  );

describe('texts that name the call on a Mac and on Linux', () => {
  it('keeps every character of the folder rules', async () => {
    const scope = {
      workingDir: MOUNT.worktreePath,
      projects: [LEDGER, NOTES],
      mounts: [MOUNT],
      activeMountId: MOUNT.mountId,
      isBridgeServing: true,
      isWindows: false,
      isSessionDirScope: false,
      canWrite: true,
    } as const;

    await expectKept({
      name: 'scope',
      blocks: [
        buildScopeGuard(scope),
        buildScopeGuard({ ...scope, isAutoChild: true }),
        buildScopeGuard({ ...scope, canWrite: false }),
        buildScopeGuard({ ...scope, isBridgeServing: false }),
        buildScopeGuard({ ...scope, mounts: [], isSessionDirScope: true }),
        buildScopeGuard({
          ...scope,
          workingDir: NOTES.rootPath,
          mounts: [],
          inPlaceFolders: [{ folder: NOTES, purpose: 'documents' }],
        }),
      ],
    });
  });

  it('keeps every character of the connections block', async () => {
    const listed = ['linear', 'sentry', 'github', 'gitlab', 'jira', 'bitbucket', 'slack'] as const;
    const connected = { providers: listed, isBridgeServing: true, isWindows: false } as const;

    await expectKept({
      name: 'integrations',
      blocks: [
        buildIntegrationsGuard(connected),
        buildIntegrationsGuard({ ...connected, isAutoChild: true }),
        buildIntegrationsGuard({ ...connected, providers: ['linear'] }),
      ],
    });
  });

  it('keeps every character of the lent tabs and of both rebase prompts', async () => {
    const lend = {
      lent: [{ tabId: 'tab-1', origin: 'https://acme.test' }],
      open: [{ tabId: 'tab-1', host: 'acme.test' }],
      isBridgeServing: true,
      canWork: true,
      isWindows: false,
    } as const;
    const rebase = {
      baseBranch: 'main',
      mountId: brandId<MountId>({ value: 'mount-1' }),
      worktreePath: MOUNT.worktreePath,
      isWindows: false,
    };

    await expectKept({
      name: 'lend-and-rebase',
      blocks: [
        buildLendGuard({ ...lend, audience: 'lead' }),
        buildLendGuard({ ...lend, audience: 'reader' }),
        buildLendGuard({ ...lend, audience: 'reader', canWork: false }),
        buildLendGuard({ ...lend, audience: 'child' }),
        buildLendGuard({ ...lend, audience: 'plain' }),
        rebasePromptFor(rebase),
        resumeRebasePromptFor(rebase),
      ],
    });
  });
});
