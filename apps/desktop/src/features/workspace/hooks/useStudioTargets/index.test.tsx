// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type WorkspaceId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { openInboxStudio } from '../../../inbox/openInboxStudio';
import { openTeamAlert } from '../../../notifications/openTeamAlert';
import { useStudioTargets } from '.';

const HERE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const THERE = brandId<WorkspaceId>({ value: 'ws-northwind' });
const THREAD = { channelId: 'C1', threadTs: '1700000000.000100' };
const FOCUS = { provider: 'linear', kind: 'issue', recordKey: 'linear:HBL-412' } as const;

let useAppStore: StoryStore;

const openWorkspace = vi.fn(async () => ({ kind: 'opened' }) as const);

const pressTeamLine = () =>
  openTeamAlert({
    notification: {
      action: {
        kind: 'open-team-thread',
        workspaceId: THERE,
        ...THREAD,
        reasonTs: THREAD.threadTs,
      },
    },
  });

const becomeOtherWindow = () => {
  useAppStore.setState({ currentWorkspaceId: THERE, boardReady: true, navigation: {} });
  renderHook(() => useStudioTargets());
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  localStorage.clear();
  await resetStoryStore();
  openWorkspace.mockClear();
  useAppStore.setState({
    currentWorkspaceId: HERE,
    navigation: {},
    openWorkspace,
    workspaces: [
      buildStoryWorkspace({ id: HERE, name: 'Harborline', slug: 'harborline' }),
      buildStoryWorkspace({ id: THERE, name: 'Northwind', slug: 'northwind' }),
    ],
  });
});

afterEach(cleanup);

describe('a page asked from another window', () => {
  it('opens the thread of a line of Team in the window that shows its workspace', async () => {
    pressTeamLine();
    await vi.waitFor(() => expect(openWorkspace).toHaveBeenCalledOnce());
    expect(useAppStore.getState().appStudio).toBeNull();

    becomeOtherWindow();

    expect(useAppStore.getState().appStudio).toEqual({ kind: 'team', thread: THREAD });
  });

  it('opens the task there too', async () => {
    openInboxStudio({ focus: FOCUS, workspaceId: THERE });
    await vi.waitFor(() => expect(openWorkspace).toHaveBeenCalledOnce());

    becomeOtherWindow();

    expect(useAppStore.getState().appStudio).toEqual({
      kind: 'inbox',
      focus: { ...FOCUS, sessionId: null },
    });
  });

  it('opens it once, and not in a window of another workspace', async () => {
    pressTeamLine();
    await vi.waitFor(() => expect(openWorkspace).toHaveBeenCalledOnce());

    useAppStore.setState({ boardReady: true });
    renderHook(() => useStudioTargets());
    expect(useAppStore.getState().appStudio).toBeNull();

    becomeOtherWindow();
    useAppStore.getState().closeStudio();
    renderHook(() => useStudioTargets());
    expect(useAppStore.getState().appStudio).toBeNull();
  });

  it('forgets the page when the workspace did not open', async () => {
    const reportError = vi.fn(async () => undefined);
    useAppStore.setState({ reportError });
    openWorkspace.mockRejectedValueOnce(new Error('window refused'));

    pressTeamLine();
    await vi.waitFor(() => expect(reportError).toHaveBeenCalledOnce());
    becomeOtherWindow();

    expect(useAppStore.getState().appStudio).toBeNull();
  });
});
