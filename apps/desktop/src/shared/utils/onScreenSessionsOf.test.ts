import { describe, expect, it } from 'vitest';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import { onScreenSessionsOf } from './onScreenSessionsOf';

const HARBORLINE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const CASCADIA = brandId<WorkspaceId>({ value: 'workspace-cascadia' });

const here = aSession({ workspaceId: HARBORLINE, goal: 'Settle the ledger-core totals' });
const there = aSession({ workspaceId: CASCADIA, goal: 'Check the notify-relay retries' });

describe('the sessions of the workspace on screen', () => {
  it('drops a session of another workspace', () => {
    const sessions = [there, here];

    expect(onScreenSessionsOf({ state: { sessions, currentWorkspaceId: HARBORLINE } })).toEqual([
      here,
    ]);
  });

  it('hands back the same list when every session is on screen', () => {
    const sessions = [here];

    expect(onScreenSessionsOf({ state: { sessions, currentWorkspaceId: HARBORLINE } })).toBe(
      sessions,
    );
  });

  it('hands back the same filtered list twice for one state', () => {
    const sessions = [there, here];
    const state = { sessions, currentWorkspaceId: HARBORLINE };

    expect(onScreenSessionsOf({ state })).toBe(onScreenSessionsOf({ state }));
  });

  it('keeps every session while no workspace is on screen', () => {
    const sessions = [there, here];

    expect(onScreenSessionsOf({ state: { sessions, currentWorkspaceId: null } })).toBe(sessions);
  });
});
