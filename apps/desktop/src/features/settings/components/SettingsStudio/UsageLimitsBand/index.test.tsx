// @vitest-environment happy-dom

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

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { SETTING_LIMIT_CONTINUE_ON_RESET } from '../../../settings';
import { UsageLimitsBand } from '.';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

const isOn = () =>
  screen.getByRole('switch', { name: 'Continue after a usage limit' }).getAttribute('aria-checked');

const toggle = () =>
  fireEvent.click(screen.getByRole('switch', { name: 'Continue after a usage limit' }));

describe('continuing after a usage limit', () => {
  it('is off until the person turns it on', async () => {
    render(<UsageLimitsBand />);
    expect(isOn()).toBe('false');

    toggle();

    await waitFor(() =>
      expect(useAppStore.getState().settings[SETTING_LIMIT_CONTINUE_ON_RESET]).toBe('true'),
    );
    expect(isOn()).toBe('true');
  });

  it('stays off when the save fails and says so under the row', async () => {
    useAppStore.setState({
      saveSetting: async () => {
        throw new Error('database is locked');
      },
    });
    render(<UsageLimitsBand />);

    toggle();

    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain("Couldn't save. Still Off."),
    );
    expect(isOn()).toBe('false');
  });
});
