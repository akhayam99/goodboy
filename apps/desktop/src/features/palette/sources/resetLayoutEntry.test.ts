import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type SessionId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { resetLayoutEntry } from './resetLayoutEntry';

const SESSION = brandId<SessionId>({ value: 'session-ledger-core' });

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => vi.restoreAllMocks());

describe('the Reset panel layout entry of the palette', () => {
  it('shows the sidebar and resets the panels of the named session, as the Settings button does', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const reset = vi.fn().mockResolvedValue(true);
    store.setState({ saveSetting: save, resetDockGrid: reset });

    const entry = resetLayoutEntry();
    entry.run();

    expect(entry.label).toBe('Reset panel layout');
    await vi.waitFor(() =>
      expect(reset).toHaveBeenCalledWith({ workspaceId: store.getState().currentWorkspaceId }),
    );
    expect(save).toHaveBeenCalledWith('sidebar.hidden', '0');
  });

  it('is there with no session open, and still shows the sidebar', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const reset = vi.fn().mockResolvedValue(false);
    store.setState({ saveSetting: save, resetDockGrid: reset });

    resetLayoutEntry().run();

    await vi.waitFor(() =>
      expect(reset).toHaveBeenCalledWith({ workspaceId: store.getState().currentWorkspaceId }),
    );
    expect(save).toHaveBeenCalledWith('sidebar.hidden', '0');
  });

  it('reports the failure and leaves the panels alone when the sidebar cannot be saved', async () => {
    const save = vi.fn().mockRejectedValue(new Error('disk full'));
    const reset = vi.fn().mockResolvedValue(true);
    const report = vi.fn().mockResolvedValue(undefined);
    store.setState({ saveSetting: save, resetDockGrid: reset, reportError: report });

    resetLayoutEntry().run();

    await vi.waitFor(() =>
      expect(report).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Couldn't reset the layout" }),
      ),
    );
    expect(reset).not.toHaveBeenCalled();
  });
});
