// @vitest-environment happy-dom

const listArchivedSessionRefs = vi.hoisted(() => vi.fn(async () => []));

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../store/storyHarness')).dbModuleMock({ listArchivedSessionRefs }),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { STORAGE_TRANSCRIPT_PERIOD_KEY } from '../../../../../store/slices/storage/storageSettings';
import { StorageTranscriptPeriodRow } from '.';

let useAppStore: StoryStore;

const trigger = () => screen.getByRole('combobox', { name: 'Delete archived transcripts after' });

const pick = ({ label }: { readonly label: string }) => {
  fireEvent.click(trigger());
  fireEvent.click(screen.getByRole('option', { name: label }));
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

describe('StorageTranscriptPeriodRow', () => {
  it('is a row with its help line, on 90 days by default', () => {
    render(<StorageTranscriptPeriodRow />);

    screen.getByText('Open sessions keep their transcripts, however old.');
    expect(trigger().textContent).toContain('90 days');
  });

  it('saves Never, and the cleanup reads the same value', async () => {
    render(<StorageTranscriptPeriodRow />);

    pick({ label: 'Never' });

    await waitFor(() =>
      expect(useAppStore.getState().settings[STORAGE_TRANSCRIPT_PERIOD_KEY]).toBe('never'),
    );
    expect(storySpies.setSetting).toHaveBeenCalledWith(
      expect.anything(),
      STORAGE_TRANSCRIPT_PERIOD_KEY,
      'never',
    );
    expect(trigger().textContent).toContain('Never');
  });

  it('shows the saved period even when the rest of Storage fails to load', async () => {
    storySpies.getSetting.mockImplementation(async (_db, key) =>
      key === STORAGE_TRANSCRIPT_PERIOD_KEY ? '365' : null,
    );
    listArchivedSessionRefs.mockRejectedValueOnce(new Error('database is locked'));
    render(<StorageTranscriptPeriodRow />);

    await expect(useAppStore.getState().loadStorage()).rejects.toThrow('database is locked');

    await waitFor(() => expect(trigger().textContent).toContain('365 days'));
  });

  it('shows Never for a stored value nobody can read, because nothing is deleted then', () => {
    useAppStore.setState({ settings: { [STORAGE_TRANSCRIPT_PERIOD_KEY]: 'soon' } });
    render(<StorageTranscriptPeriodRow />);

    expect(trigger().textContent).toContain('Never');
  });

  it('keeps the old value when the save fails', async () => {
    useAppStore.setState({ settings: { [STORAGE_TRANSCRIPT_PERIOD_KEY]: 'never' } });
    storySpies.setSetting.mockRejectedValueOnce(new Error('disk is full'));
    render(<StorageTranscriptPeriodRow />);

    pick({ label: '90 days' });

    expect((await screen.findByRole('alert')).textContent).toContain("Couldn't save. Still Never.");
    expect(useAppStore.getState().settings[STORAGE_TRANSCRIPT_PERIOD_KEY]).toBe('never');
  });

  it('resets to 90 days from the row', async () => {
    useAppStore.setState({ settings: { [STORAGE_TRANSCRIPT_PERIOD_KEY]: '365' } });
    render(<StorageTranscriptPeriodRow />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Reset Delete archived transcripts after to default' }),
    );

    await waitFor(() => expect(trigger().textContent).toContain('90 days'));
    expect(storySpies.setSetting).toHaveBeenCalledWith(
      expect.anything(),
      STORAGE_TRANSCRIPT_PERIOD_KEY,
      '90',
    );
  });
});
