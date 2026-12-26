// @vitest-environment happy-dom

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

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { SETTING_REPO_CHECK_MINUTES } from '../../settings';
import { RepoCheckBand } from './RepoCheckBand';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

const toggle = () => screen.getByRole('switch', { name: 'Look for new commits' });

describe('how often the repositories are checked', () => {
  it('looks every five minutes by default, and Off stops it', async () => {
    render(<RepoCheckBand />);
    expect(toggle().getAttribute('aria-checked')).toBe('true');
    screen.getByText('Every 5 minutes. Your files stay as they are.');

    fireEvent.click(toggle());

    await waitFor(() =>
      expect(useAppStore.getState().settings[SETTING_REPO_CHECK_MINUTES]).toBe('0'),
    );
    screen.getByText('Only when you ask for it.');

    fireEvent.click(toggle());
    await waitFor(() =>
      expect(useAppStore.getState().settings[SETTING_REPO_CHECK_MINUTES]).toBe('5'),
    );
  });

  it('keeps an interval you stored before, and names it', () => {
    useAppStore.setState({ settings: { [SETTING_REPO_CHECK_MINUTES]: '30' } });
    render(<RepoCheckBand />);

    expect(toggle().getAttribute('aria-checked')).toBe('true');
    screen.getByText('Every 30 minutes. Your files stay as they are.');
  });

  it('keeps the old value when the save fails and says so under the row', async () => {
    const reportError = vi.fn(async () => undefined);
    useAppStore.setState({
      settings: { [SETTING_REPO_CHECK_MINUTES]: '30' },
      saveSetting: async () => {
        throw new Error('database is locked');
      },
      reportError,
    });
    render(<RepoCheckBand />);

    fireEvent.click(toggle());

    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain("Couldn't save. Still On."),
    );
    expect(toggle().getAttribute('aria-checked')).toBe('true');
    expect(useAppStore.getState().settings[SETTING_REPO_CHECK_MINUTES]).toBe('30');
    expect(reportError).not.toHaveBeenCalled();
  });
});
