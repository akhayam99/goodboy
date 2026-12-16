import { describe, expect, it } from 'vitest';
import type { Session, SessionId, WorkspaceId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import { brandedId } from '../history/testing/brandedId';
import { terminalFocusSessionOf } from './terminalFocusSessionOf';

const HARBORLINE = brandedId<WorkspaceId>({ value: 'workspace-harborline' });
const NORTHWIND = brandedId<WorkspaceId>({ value: 'workspace-northwind' });

const SESSION_A = aSession({
  id: brandedId<SessionId>({ value: 'session-a' }),
  workspaceId: HARBORLINE,
});
const SESSION_B = aSession({
  id: brandedId<SessionId>({ value: 'session-b' }),
  workspaceId: HARBORLINE,
});
const SESSION_C = aSession({
  id: brandedId<SessionId>({ value: 'session-c' }),
  workspaceId: NORTHWIND,
});

const SESSIONS: ReadonlyArray<Session> = [SESSION_A, SESSION_B, SESSION_C];

describe('terminalFocusSessionOf', () => {
  it('follows the session in front of the page', () => {
    expect(
      terminalFocusSessionOf({
        state: { sessions: SESSIONS, currentSessionId: SESSION_A.id },
        sessionId: SESSION_B.id,
        workspaceId: HARBORLINE,
      }),
    ).toBe(SESSION_A.id);
  });

  it('keeps the session of the terminal when the page shows no session', () => {
    expect(
      terminalFocusSessionOf({
        state: { sessions: SESSIONS, currentSessionId: null },
        sessionId: SESSION_B.id,
        workspaceId: HARBORLINE,
      }),
    ).toBe(SESSION_B.id);
  });

  it('keeps the session of the terminal when the page sits in another workspace', () => {
    expect(
      terminalFocusSessionOf({
        state: { sessions: SESSIONS, currentSessionId: SESSION_C.id },
        sessionId: SESSION_B.id,
        workspaceId: HARBORLINE,
      }),
    ).toBe(SESSION_B.id);
  });

  it('stays on the workspace terminal when it has no session', () => {
    expect(
      terminalFocusSessionOf({
        state: { sessions: SESSIONS, currentSessionId: SESSION_A.id },
        sessionId: null,
        workspaceId: HARBORLINE,
      }),
    ).toBeNull();
  });
});
