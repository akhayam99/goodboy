// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../../shared/lib/db', async () =>
  (await import('../../../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
} from '../../../../../../store/storyHarness';
import { MOCK_SCENES } from '../../../registry';
import { REPO_PULL_SCENES } from './place';

const WAIT = { timeout: 15_000 };

type MountParams = {
  readonly id: keyof typeof REPO_PULL_SCENES;
};

const mount = async ({ id }: MountParams): Promise<HTMLElement> => {
  const Scene = REPO_PULL_SCENES[id];
  render(<Scene />);
  return screen.findByRole('dialog', { name: 'Projects to pull' }, WAIT);
};

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  stubStoryInvoke({});
});

afterEach(() => {
  cleanup();
});

describe('the pull popover scenes', () => {
  it('registers every scene for the capture', () => {
    for (const [id, scene] of Object.entries(REPO_PULL_SCENES)) {
      expect(Object.entries(MOCK_SCENES)).toContainEqual([id, scene]);
    }
  });

  it('shows the badge alone beside the Workspace row', async () => {
    const Scene = REPO_PULL_SCENES['repo-pull-badge'];
    render(<Scene />);

    const badge = await screen.findByRole('button', { name: '3 repositories behind' }, WAIT);
    expect(badge.getAttribute('aria-expanded')).toBe('false');
  });

  it('puts the starred project first and Pull all on top', async () => {
    const panel = await mount({ id: 'repo-pull-three' });

    const names = [...panel.querySelectorAll('[data-pull-row]')].map((row) =>
      row.getAttribute('data-pull-row'),
    );
    expect(names[0]).toBe('notify-relay');
    within(panel).getByRole('button', { name: 'Pull all' });
  });

  it('has no Pull all for one project', async () => {
    const panel = await mount({ id: 'repo-pull-one' });

    expect(within(panel).queryByRole('button', { name: 'Pull all' })).toBeNull();
  });

  it('lists twenty projects', async () => {
    const panel = await mount({ id: 'repo-pull-many' });

    expect(panel.querySelectorAll('[data-pull-row]')).toHaveLength(20);
  });

  it('names the files in the way in the row they belong to', async () => {
    const panel = await mount({ id: 'repo-pull-refused' });

    const row = panel.querySelector('[data-pull-row="payments-api"]');
    expect(row?.textContent).toContain('src/payouts/settle.ts');
  });

  it('ends on one line once everything is pulled', async () => {
    const panel = await mount({ id: 'repo-pull-done' });

    await within(panel).findByText('Nothing left to pull', {}, WAIT);
  });

  it('marks the rows that are pulling', async () => {
    const panel = await mount({ id: 'repo-pull-pulling' });

    expect(panel.querySelectorAll('[data-pull-row] [aria-busy="true"]')).toHaveLength(2);
  });

  it('opens from the top bar with the sidebar hidden, and closes with Escape', async () => {
    const panel = await mount({ id: 'repo-pull-bar' });
    expect(document.querySelector('[data-shell-rail-item="workspacePage"]')).toBeNull();

    fireEvent.keyDown(panel, { key: 'Escape' });

    await waitFor(
      () => expect(screen.queryByRole('dialog', { name: 'Projects to pull' })).toBeNull(),
      WAIT,
    );
  });
});
