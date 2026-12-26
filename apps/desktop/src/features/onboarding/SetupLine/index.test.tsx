// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
} from '../../../store/storyHarness';
import { OPEN_WIZARD_EVENT, hydrateOnboardingFromDb, pauseWizard } from '../onboardingSettings';
import { SetupLine } from './index';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  await hydrateOnboardingFromDb();
  await pauseWizard();
});

afterEach(cleanup);

describe('the line of a setup that stopped', () => {
  it('says where it stopped in one sentence and goes on there', () => {
    const opened = vi.fn();
    window.addEventListener(OPEN_WIZARD_EVENT, opened, { once: true });
    render(<SetupLine isMainWindow />);

    screen.getByText('Setup stopped at your agent.');
    fireEvent.click(screen.getByRole('button', { name: 'Go on' }));
    expect(opened).toHaveBeenCalledOnce();
  });

  it('goes away for good when it is hidden', async () => {
    render(<SetupLine isMainWindow />);
    fireEvent.click(screen.getByRole('button', { name: 'Hide setup' }));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Setup' })).toBeNull());
    cleanup();
    await hydrateOnboardingFromDb();
    render(<SetupLine isMainWindow />);
    expect(screen.queryByRole('region', { name: 'Setup' })).toBeNull();
  });

  it('shows nothing in a second window, which has no setup', () => {
    render(<SetupLine isMainWindow={false} />);
    expect(screen.queryByRole('region', { name: 'Setup' })).toBeNull();
  });
});
