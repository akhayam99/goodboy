// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type SessionId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { isEmptySessionOf } from './isEmptySessionOf';

const SESSION = brandId<SessionId>({ value: 'session-harborline' });

let useAppStore: StoryStore;

const isEmpty = (): boolean =>
  isEmptySessionOf({ state: useAppStore.getState(), sessionId: SESSION });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    sessionPhaseRuns: { [SESSION]: [] },
    sessionArtifacts: { [SESSION]: [] },
    sessionPlans: { [SESSION]: [] },
    sessionProjectMounts: { [SESSION]: [] },
    sessionBranches: { [SESSION]: '' },
  });
});

describe('a session with nothing in it', () => {
  it('is empty once every part was read and holds nothing', () => {
    expect(isEmpty()).toBe(true);
  });

  it.each([
    'sessionPhaseRuns',
    'sessionArtifacts',
    'sessionPlans',
    'sessionProjectMounts',
  ] as const)('is not called empty while %s was not read yet', (part) => {
    useAppStore.setState({ [part]: {} });

    expect(isEmpty()).toBe(false);
  });

  it('is not empty with a branch', () => {
    useAppStore.setState({ sessionBranches: { [SESSION]: 'hl/fix-totals' } });

    expect(isEmpty()).toBe(false);
  });
});
