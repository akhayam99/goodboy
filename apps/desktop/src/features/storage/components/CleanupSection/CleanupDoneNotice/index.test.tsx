// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { CleanupDoneNotice } from '.';

const AGENTS = {
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
  linux: 'Mozilla/5.0 (X11; Linux x86_64)',
  windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
} as const;

const CLEANED = {
  id: 'snapshot:data.db.pre-m90',
  label: 'data.db.pre-m90.bak',
  bytes: 1024,
  restore: {
    kind: 'files',
    moves: [{ from: '/data/data.db.pre-m90.bak', to: '/cleaned/data.db.pre-m90.bak' }],
  },
} as const;

let useAppStore: StoryStore;

type ShowParams = {
  readonly system: keyof typeof AGENTS;
};

const show = ({ system }: ShowParams) => {
  vi.spyOn(globalThis.navigator, 'userAgent', 'get').mockReturnValue(AGENTS[system]);
  useAppStore.setState({
    cleanupDone: { entries: [CLEANED], isUndoing: false, undoFailures: [], restoredCount: null },
  });
  render(<CleanupDoneNotice />);
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ reveal_in_file_manager: undefined });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('where the cleaned things went', () => {
  it.each(['mac', 'linux'] as const)('says the Trash on %s, with Undo alone', (system) => {
    show({ system });

    expect(screen.getByRole('status').textContent).toContain('Everything went to the Trash.');
    expect(screen.queryByRole('button', { name: /^Show in/ })).toBeNull();
  });

  it('says the folder on Windows and shows the copy in it', () => {
    show({ system: 'windows' });

    expect(screen.getByRole('status').textContent).toContain(
      "Everything went to Goodboy's folder.",
    );
    fireEvent.click(screen.getByRole('button', { name: 'Show in folder' }));
    expect(storySpies.tauriInvoke).toHaveBeenCalledWith('reveal_in_file_manager', {
      path: '/cleaned/data.db.pre-m90.bak',
    });
  });
});
