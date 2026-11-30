// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

import { renderHook } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { aSession, aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { useToolScope } from '.';

const WORKSPACE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const SESSION = brandId<SessionId>({ value: 'session-ledger-core' });

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    workspaces: [aWorkspace({ id: WORKSPACE, name: 'Harborline' })],
    currentWorkspaceId: WORKSPACE,
    sessions: [aSession({ id: SESSION, workspaceId: WORKSPACE, goal: 'Fix ledger-core rounding' })],
  });
});

describe('useToolScope', () => {
  it('names the session a tool looks at', () => {
    const { result } = renderHook(() => useToolScope({ sessionId: SESSION }));
    expect(result.current).toBe('Fix ledger-core rounding');
  });

  it('names the workspace when the tool is not in a session', () => {
    const { result } = renderHook(() => useToolScope({ sessionId: null }));
    expect(result.current).toBe('Harborline');
  });

  it('falls back to the workspace when the session is gone', () => {
    const gone = brandId<SessionId>({ value: 'session-gone' });
    const { result } = renderHook(() => useToolScope({ sessionId: gone }));
    expect(result.current).toBe('Harborline');
  });
});
