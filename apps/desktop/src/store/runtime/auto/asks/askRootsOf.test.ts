// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type ProjectId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { aProject, aSession } from '@goodboy/types/testing';
import { askRootsOf } from './askRootsOf';

const SESSION_ID = brandId<SessionId>({ value: 'session-booking' });
const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });

const projectIn = (name: string, kind: 'folder' | 'repo') =>
  aProject({
    id: brandId<ProjectId>({ value: `project-${name}` }),
    name,
    kind,
    workspaceId: WORKSPACE_ID,
    rootPath: `/work/${name}`,
  });

describe('the roots a permission request is judged with', () => {
  it('counts the folder a session works in, never the checkout of a repository', () => {
    const roots = askRootsOf({
      sessionId: SESSION_ID,
      state: {
        sessions: [aSession({ id: SESSION_ID, workspaceId: WORKSPACE_ID })],
        projects: [projectIn('harborline', 'folder'), projectIn('ledger-core', 'repo')],
        sessionProjectMounts: {},
        sessionMounts: {},
      },
    });

    expect(roots).toEqual(['/work/harborline']);
  });
});
