// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  brandId,
  type GhTokenStatus,
  type IntegrationBinding,
  type IntegrationCredentialId,
  type IntegrationBindingId,
  type IsoDateTime,
  type WorkspaceId,
} from '@goodboy/types';
import { accountRowsOf } from './accountRowsOf';

const CREDENTIAL = brandId<IntegrationCredentialId>({ value: 'credential-linear' });

const LINEAR: IntegrationBinding = {
  id: brandId<IntegrationBindingId>({ value: 'binding-linear' }),
  workspaceId: brandId<WorkspaceId>({ value: 'workspace-harborline' }),
  projectId: null,
  credentialId: CREDENTIAL,
  createdAt: brandId<IsoDateTime>({ value: '2026-11-01T10:00:00.000Z' }),
  updatedAt: brandId<IsoDateTime>({ value: '2026-11-01T10:00:00.000Z' }),
  provider: 'linear',
  config: { workspaceUrlKey: 'harborline', viewerUserId: 'viewer', viewerName: 'Robin Hale' },
};

const CONNECTED: GhTokenStatus = { mode: 'gh-cli', available: true, user: 'robin-hale' };

const OVERRIDE: GhTokenStatus = { ...CONNECTED, scoped: true };

const INHERITED: GhTokenStatus = { ...CONNECTED, scoped: false };

const ABSENT: GhTokenStatus = { mode: 'absent', available: false };

describe('accountRowsOf', () => {
  it('says a global GitHub connection acts on all workspaces', () => {
    const rows = accountRowsOf({
      workspaceName: 'Harborline',
      integrations: [],
      workspaceGithub: ABSENT,
      globalGithub: CONNECTED,
      usage: {},
    });
    expect(rows).toEqual([
      { provider: 'github', name: 'GitHub', detail: 'robin-hale · all workspaces' },
    ]);
  });

  it('says a workspace GitHub key is a different key', () => {
    const rows = accountRowsOf({
      workspaceName: 'Harborline',
      integrations: [],
      workspaceGithub: OVERRIDE,
      globalGithub: CONNECTED,
      usage: {},
    });
    expect(rows[0]?.detail).toBe('robin-hale · A different key for Harborline');
  });

  it('treats a workspace status that inherits the global key as no override', () => {
    const rows = accountRowsOf({
      workspaceName: 'Harborline',
      integrations: [],
      workspaceGithub: INHERITED,
      globalGithub: CONNECTED,
      usage: {},
    });
    expect(rows).toEqual([
      { provider: 'github', name: 'GitHub', detail: 'robin-hale · all workspaces' },
    ]);
  });

  it('lists one row for each connected tool and none for the others', () => {
    const rows = accountRowsOf({
      workspaceName: 'Harborline',
      integrations: [LINEAR],
      workspaceGithub: null,
      globalGithub: null,
      usage: {},
    });
    expect(rows).toEqual([
      { provider: 'linear', name: 'Linear', detail: 'Robin Hale · A different key for Harborline' },
    ]);
  });

  it('says a key used by several workspaces is shared', () => {
    const rows = accountRowsOf({
      workspaceName: 'Harborline',
      integrations: [LINEAR],
      workspaceGithub: null,
      globalGithub: null,
      usage: { [CREDENTIAL]: 2 },
    });
    expect(rows[0]?.detail).toBe('Robin Hale · Shared with other workspaces');
  });

  it('lists nothing when nothing is connected', () => {
    expect(
      accountRowsOf({
        workspaceName: 'Harborline',
        integrations: [],
        workspaceGithub: undefined,
        globalGithub: undefined,
        usage: {},
      }),
    ).toEqual([]);
  });
});
