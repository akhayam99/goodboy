// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { brandId, type SessionId } from '@goodboy/types';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../store/storyHarness')).dbModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).dbLibModuleMock(),
);

import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { ResetLayoutBand } from '.';

const SESSION = brandId<SessionId>({ value: 'session-ledger-core' });

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

describe('ResetLayoutBand', () => {
  it('shows the sidebar and resets the panels of the window it was opened in', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const reset = vi.fn().mockResolvedValue(true);
    store.setState({ currentSessionId: SESSION, saveSetting: save, resetDockGrid: reset });
    render(<ResetLayoutBand />);

    fireEvent.click(screen.getByRole('button', { name: 'Reset panel layout' }));

    await waitFor(() =>
      expect(reset).toHaveBeenCalledWith({ workspaceId: store.getState().currentWorkspaceId }),
    );
    expect(save).toHaveBeenCalledWith('sidebar.hidden', '0');
  });

  it('says so and leaves the panels alone when the sidebar cannot be saved', async () => {
    const save = vi.fn().mockRejectedValue(new Error('disk full'));
    const reset = vi.fn().mockResolvedValue(true);
    store.setState({ currentSessionId: SESSION, saveSetting: save, resetDockGrid: reset });
    render(<ResetLayoutBand />);

    fireEvent.click(screen.getByRole('button', { name: 'Reset panel layout' }));

    await screen.findByText("Couldn't reset the layout. Try again.");
    expect(reset).not.toHaveBeenCalled();
  });
});
