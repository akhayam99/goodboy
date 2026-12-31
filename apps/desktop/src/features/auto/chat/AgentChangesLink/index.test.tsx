// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { folderPlaceIdOf } from '@goodboy/core/auto';
import { brandId, type ProjectId } from '@goodboy/types';
import { folderChangeKey } from '../../../file-versions/folderChangeKey';
import { aDelegation, FIXTURE_SESSION } from '../../testing/autoViewFixtures';
import { AgentChangesLink } from '.';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

const HARBORLINE = '/work/harborline';

const DELEGATION = {
  ...aDelegation({
    key: 'one',
    role: 'implementer',
    state: 'settled',
    outcome: 'completed',
    result: {
      verified: {
        changedFiles: [{ path: 'src/booking.ts', ownership: 'attempt', runId: 'run-2' }],
        changedTotals: { files: 3, added: 40, removed: 2 },
      },
    },
  }),
  target: {
    mountId: folderPlaceIdOf({ projectId: brandId<ProjectId>({ value: 'project-harborline' }) }),
    worktreePath: HARBORLINE,
    branch: '',
  },
};

describe('the files of an agent in a folder', () => {
  it('opens Changes on the first file of that turn', () => {
    const navigate = vi.fn();
    act(() => {
      useAppStore.setState({ navigate });
    });
    render(<AgentChangesLink sessionId={FIXTURE_SESSION} delegation={DELEGATION} />);

    fireEvent.click(screen.getByRole('button', { name: 'Open 3 files changed' }));

    expect(useAppStore.getState().sessionFileVersionSelectedPath[FIXTURE_SESSION]).toBe(
      folderChangeKey({ folderPath: HARBORLINE, runId: 'run-2', relativePath: 'src/booking.ts' }),
    );
    expect(navigate).toHaveBeenCalledTimes(1);
  });
});
