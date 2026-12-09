// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { ShellTourCard } from '.';

const TOUR = 'shell.tourSeen';

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

type SeedParams = {
  readonly seenVersion: string | null;
  readonly stored?: string;
};

const seed = ({ seenVersion, stored }: SeedParams): void => {
  store.setState((state) => ({
    changelogSeenHydrated: true,
    changelogSeenVersion: seenVersion,
    settings: stored === undefined ? state.settings : { ...state.settings, [TOUR]: stored },
  }));
};

describe('ShellTourCard', () => {
  it('shows three lines to a copy that last saw an older release, and remembers the answer', async () => {
    seed({ seenVersion: '0.56.1' });
    render(<ShellTourCard />);

    await screen.findByRole('region', { name: 'What moved in this update' });
    expect(screen.getByText('Pinned sessions are in the sidebar.')).toBeDefined();
    expect(store.getState().settings[TOUR]).toBe('due');

    fireEvent.click(screen.getByRole('button', { name: 'Close this note' }));

    await waitFor(() => expect(store.getState().settings[TOUR]).toBe('seen'));
    expect(screen.queryByRole('region', { name: 'What moved in this update' })).toBeNull();
  });

  it('stays away on a new install and marks it as seen', async () => {
    seed({ seenVersion: null });
    render(<ShellTourCard />);

    await waitFor(() => expect(store.getState().settings[TOUR]).toBe('seen'));
    expect(screen.queryByRole('region', { name: 'What moved in this update' })).toBeNull();
  });

  it('stays away once it was closed', async () => {
    seed({ seenVersion: '0.56.1', stored: 'seen' });
    render(<ShellTourCard />);

    await act(async () => undefined);
    expect(screen.queryByRole('region', { name: 'What moved in this update' })).toBeNull();
  });

  it('adds a line to the note when the saved layout could not be read, and drops it on close', async () => {
    seed({ seenVersion: '0.56.1', stored: 'due' });
    store.setState({ isShellLayoutUnread: true });
    render(<ShellTourCard />);

    await screen.findByText(
      "Goodboy couldn't read your saved layout, so it started the default one.",
    );

    fireEvent.click(screen.getByRole('button', { name: 'Close this note' }));

    await waitFor(() => expect(store.getState().isShellLayoutUnread).toBe(false));
    expect(screen.queryByRole('region', { name: 'What moved in this update' })).toBeNull();
  });

  it('shows the note for an unreadable layout even after the tour was closed', async () => {
    seed({ seenVersion: '0.56.1', stored: 'seen' });
    store.setState({ isShellLayoutUnread: true });
    render(<ShellTourCard />);

    await screen.findByRole('region', { name: 'What moved in this update' });
    screen.getByText("Goodboy couldn't read your saved layout, so it started the default one.");
  });

  it('keeps the card and says so when the answer cannot be saved, then closes on a retry', async () => {
    seed({ seenVersion: '0.56.1', stored: 'due' });
    const save = vi.fn().mockRejectedValueOnce(new Error('disk full'));
    store.setState({ saveSetting: save });
    render(<ShellTourCard />);

    fireEvent.click(await screen.findByRole('button', { name: 'Close this note' }));

    await screen.findByText("Couldn't save that. Try again.");
    expect(screen.getByRole('region', { name: 'What moved in this update' })).toBeDefined();

    save.mockResolvedValueOnce(undefined);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    expect(save).toHaveBeenLastCalledWith(TOUR, 'seen');
  });
});
