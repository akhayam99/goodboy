import { describe, expect, it } from 'vitest';
import type { MountId, ProjectId, SessionId, SessionProjectMount } from '@goodboy/types';
import { brandId } from '@goodboy/types';

import { buildScopeGuard } from '../../store/slices/project-mounts/scopeGuard';
import { buildIntegrationsGuard } from '../../store/slices/turn/integrationsGuard';
import { localizeInvocation } from './localizeInvocation';
import { BASH_QUERY_INVOCATION } from './queryBridge';

const POWERSHELL_INVOCATION = '& "$env:GOODBOY_BIN" query';

const LEDGER_MOUNT: SessionProjectMount = {
  mountId: brandId<MountId>({ value: 'mount-ledger' }),
  projectId: brandId<ProjectId>({ value: 'project-ledger' }),
  mountName: 'ledger-core',
  worktreePath: '/work/harborline/ledger-core',
  repoRoot: '/work/harborline/ledger-core',
  branch: 'goodboy/goal',
  sessionId: brandId<SessionId>({ value: 'session-harborline' }),
  lastWorktreePath: null,
  baseBranch: null,
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 0,
};

const integrationsGuard = (): string =>
  buildIntegrationsGuard({ providers: ['linear', 'github'], isBridgeServing: true });

describe('localizeInvocation', () => {
  it('leaves the bash form untouched', () => {
    const text = integrationsGuard();

    expect(localizeInvocation({ text, invocation: BASH_QUERY_INVOCATION })).toBe(text);
  });

  it('writes every call of the integrations block in the form of the provider shell', () => {
    const text = localizeInvocation({
      text: integrationsGuard(),
      invocation: POWERSHELL_INVOCATION,
    });

    expect(text).toContain('`& "$env:GOODBOY_BIN" query linear issue ENG-123`');
    expect(text).toContain('`& "$env:GOODBOY_BIN" query <provider> --help`');
    expect(text).not.toContain('"$GOODBOY_BIN"');
    expect(text).not.toContain('$GOODBOY_BIN');
  });

  it('writes the mount commands of the scope block in the form of the provider shell', () => {
    const scope = buildScopeGuard({
      workingDir: '/work/harborline',
      projects: [],
      mounts: [LEDGER_MOUNT],
      isBridgeServing: true,
      isSessionDirScope: true,
      canWrite: true,
    });

    const text = localizeInvocation({ text: scope, invocation: POWERSHELL_INVOCATION });

    expect(scope).toContain('"$GOODBOY_BIN" query mount list');
    expect(text).toContain('& "$env:GOODBOY_BIN" query mount list');
    expect(text).toContain('& "$env:GOODBOY_BIN" query github push --mount <id>');
    expect(text).not.toContain('"$GOODBOY_BIN"');
  });
});
