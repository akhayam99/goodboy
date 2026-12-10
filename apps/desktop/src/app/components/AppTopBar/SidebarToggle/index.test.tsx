// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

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
import { SETTING_SIDEBAR_HIDDEN } from '../../../../features/settings/settings';
import { SidebarToggle } from '.';

let store: StoryStore;
const saveSetting = vi.fn(async () => undefined);

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  saveSetting.mockClear();
  store.setState({ saveSetting });
});

afterEach(cleanup);

describe('SidebarToggle', () => {
  it('hides the sidebar from a click while it is shown', () => {
    render(<SidebarToggle />);

    fireEvent.click(screen.getByRole('button', { name: 'Hide the sidebar' }));

    expect(saveSetting).toHaveBeenCalledWith(SETTING_SIDEBAR_HIDDEN, '1');
  });

  it('shows the sidebar again from a click while it is hidden', () => {
    store.setState({ settings: { [SETTING_SIDEBAR_HIDDEN]: '1' } });
    render(<SidebarToggle />);

    fireEvent.click(screen.getByRole('button', { name: 'Show the sidebar' }));

    expect(saveSetting).toHaveBeenCalledWith(SETTING_SIDEBAR_HIDDEN, '0');
  });
});
