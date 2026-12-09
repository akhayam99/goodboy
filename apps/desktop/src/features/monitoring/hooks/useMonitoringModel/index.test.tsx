// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { brandId, type WorkspaceId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { MonitoringTarget } from '../../monitoringTarget';
import { useMonitoringModel } from './index';

const TARGET: MonitoringTarget = {
  workspaceId: 'w-harborline',
  projectId: 'payments-api',
  branch: 'hl/fix-duplicate-credit',
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    currentWorkspaceId: brandId<WorkspaceId>({ value: 'w-harborline' }),
    monitorPinned: [
      { port: 5005, description: 'ledger-core' },
      { port: 5006, description: 'notify-relay' },
    ],
  });
});

afterEach(cleanup);

describe('useMonitoringModel pages', () => {
  it('keeps every pinned port on the all-ports page', () => {
    useAppStore.setState({ appStudio: { kind: 'monitoring', target: null } });

    const { result } = renderHook(() => useMonitoringModel());

    expect(result.current.pinned).toHaveLength(2);
    expect(result.current.items).toEqual([]);
  });

  it('keeps only the ports on the branch page, not the pinned ones elsewhere', () => {
    useAppStore.setState({ appStudio: { kind: 'monitoring', target: TARGET } });

    const { result } = renderHook(() => useMonitoringModel());

    expect(result.current.pinned).toEqual([]);
    expect(result.current.items).toEqual([]);
    expect(result.current.isBranchEmpty).toBe(true);
  });
});
