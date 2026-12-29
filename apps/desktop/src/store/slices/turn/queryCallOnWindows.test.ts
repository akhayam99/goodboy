import { brandId, type MountId, type ProjectId, type SessionId } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { rebasePromptFor } from '../../../features/session/hooks/useRebaseAgent/rebasePromptFor';
import { resumeRebasePromptFor } from '../../../features/session/hooks/useRebaseAgent/resumeRebasePromptFor';
import { buildScopeGuard } from '../project-mounts/scopeGuard';
import { buildIntegrationsGuard } from './integrationsGuard';
import { buildLendGuard } from './lend/lendGuard';

const MOUNT_ID = brandId<MountId>({ value: 'mount-1' });

const WORKTREE = 'C:\\worktrees\\goal\\ledger-core';

const scope = (): string =>
  buildScopeGuard({
    workingDir: WORKTREE,
    projects: [],
    mounts: [
      {
        mountId: MOUNT_ID,
        projectId: brandId<ProjectId>({ value: 'project-ledger' }),
        mountName: 'ledger-core',
        worktreePath: WORKTREE,
        repoRoot: 'C:\\repos\\ledger-core',
        branch: 'acme/feat-retry',
        sessionId: brandId<SessionId>({ value: 'session-1' }),
        lastWorktreePath: null,
        baseBranch: 'main',
        parallelIndex: 0,
        isAttached: true,
        diskState: 'present',
        revision: 1,
      },
    ],
    isBridgeServing: true,
    isWindows: true,
    isSessionDirScope: false,
    canWrite: true,
  });

const connections = (): string =>
  buildIntegrationsGuard({ providers: ['linear'], isBridgeServing: true, isWindows: true });

const lentTabs = (): string =>
  buildLendGuard({
    audience: 'reader',
    lent: [{ tabId: 'tab-1', origin: 'https://acme.test' }],
    open: [],
    isBridgeServing: true,
    canWork: true,
    isWindows: true,
  });

const REBASE = {
  baseBranch: 'main',
  mountId: MOUNT_ID,
  worktreePath: WORKTREE,
  isWindows: true,
} as const;

describe('the call a turn reads on Windows', () => {
  it.each([
    ['the folder rules', scope(), '`goodboy query mount list`'],
    ['the folder rules, for a push', scope(), '`goodboy query github push --mount <id>`'],
    ['the folder rules, for a mount', scope(), '`goodboy query project materialize <name>'],
    ['the connections', connections(), '`goodboy query linear issue ENG-123`'],
    ['the lent tabs', lentTabs(), '`goodboy query browser tabs`'],
    ['a rebase', rebasePromptFor(REBASE), 'goodboy query github push --mount mount-1'],
    ['a resumed rebase', resumeRebasePromptFor(REBASE), 'goodboy query github push --mount'],
  ])('is the plain word in %s', (_name, text, call) => {
    expect(text).toContain(call);
    expect(text).not.toContain('GOODBOY_BIN');
    expect(text).not.toContain('Keep the quotes');
  });

  it('comes with the way to send a long text and to check it arrived', () => {
    expect(connections()).toContain('--body-file <path>');
    expect(connections()).toContain('how many characters came in');
  });
});
