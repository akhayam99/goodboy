// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn(async () => null) }));
vi.mock('@tauri-apps/api/path', () => ({ homeDir: vi.fn(async () => '/mock') }));

import { act, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  stubStoryInvoke,
} from '../../../store/storyHarness';
import { FirstRunForm } from './testing/FirstRunForm';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ find_code_folders: { lookedIn: [], cut: null, folders: [] } });
});

afterEach(cleanup);

describe('an error handed to the new workspace form', () => {
  it('is drawn in the action row, beside the buttons it blocks', async () => {
    render(<FirstRunForm error="The folder moved" onBack={() => undefined} />);
    await act(async () => undefined);

    const actions = document.querySelector<HTMLElement>('[data-slot="form-actions"]');
    expect(actions).not.toBeNull();
    within(actions ?? document.body).getByText('The folder moved');
    expect(screen.getAllByText('The folder moved')).toHaveLength(1);
  });

  it('draws nothing when there is none', async () => {
    render(<FirstRunForm onBack={() => undefined} />);
    await act(async () => undefined);

    expect(screen.queryByRole('alert')).toBeNull();
  });
});
