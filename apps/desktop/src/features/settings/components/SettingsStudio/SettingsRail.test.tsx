// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../store/storyHarness';
import { SettingsRail } from './SettingsRail';
import { settingsDirectory, type SettingsStatus } from './settingsDirectory';

const STATUS: SettingsStatus = {
  subtitles: {
    updatesText: 'Update available',
    updatesTone: 'info',
    storageText: undefined,
    storageTone: undefined,
  },
};

type MountParams = {
  readonly pageKey?: string;
  readonly isIphonePaired?: boolean;
};

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

const mount = ({ pageKey = 'app:general', isIphonePaired = false }: MountParams = {}) => {
  const onSelect = vi.fn();
  const groups = settingsDirectory({ status: STATUS, isIphonePaired });
  render(<SettingsRail pageKey={pageKey} groups={groups} onSelect={onSelect} />);
  return { onSelect };
};

describe('SettingsRail', () => {
  it('lists only the This Mac pages, with no heading and no workspace group', () => {
    mount();

    expect(screen.queryAllByRole('heading', { level: 2 })).toEqual([]);
    screen.getByRole('list', { name: 'This Mac settings' });
    expect(screen.getAllByRole('list')).toHaveLength(1);
    expect(screen.queryByText('Open a workspace to see its settings.')).toBeNull();
  });

  it('draws every page row as one line of text', () => {
    mount();
    const nav = screen.getByRole('navigation', { name: 'Settings scopes' });
    const groups = settingsDirectory({ status: STATUS });
    const labels = new Set(groups.flatMap((group) => group.pages.map((page) => page.label)));

    const rows = within(nav)
      .getAllByRole('listitem')
      .map((item) => item.textContent ?? '');
    expect(rows.length).toBeGreaterThan(3);
    expect(rows.filter((row) => !labels.has(row))).toEqual([]);
  });

  it('lists the pages in order, without iPhone until a phone is paired', () => {
    mount();

    expect(
      within(screen.getByRole('list', { name: 'This Mac settings' }))
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual([
      'Look and alerts',
      'Editor, terminal, git',
      'Keyboard shortcuts',
      'Storage and search',
      'Backup and reset',
      'Voice',
    ]);
  });

  it('shows iPhone once a phone is paired', () => {
    mount({ isIphonePaired: true });

    const app = screen.getByRole('list', { name: 'This Mac settings' });
    expect(within(app).getByRole('button', { name: 'iPhone' }).textContent).toBe('iPhone');
  });

  it('shows iPhone while its page is open, even with no phone paired', () => {
    mount({ pageKey: 'app:iphone' });

    const app = screen.getByRole('list', { name: 'This Mac settings' });
    expect(within(app).getByRole('button', { name: 'iPhone' }).getAttribute('aria-current')).toBe(
      'true',
    );
  });

  it.each(['Projects', 'Models', 'Lead and workflows', 'Permissions', 'Branches', 'About you'])(
    'has no %s row, because the workspace pages live on the Workspace page',
    (label) => {
      mount();

      expect(screen.queryByRole('button', { name: new RegExp(`^${label}`) })).toBeNull();
    },
  );

  it('has no Providers or Integrations folder left', () => {
    mount();

    expect(screen.queryByRole('list', { name: 'Providers settings' })).toBeNull();
    expect(screen.queryByRole('list', { name: 'Integrations settings' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Providers/ })).toBeNull();
  });

  it('holds only settings pages, with no row pointing to Connections', () => {
    mount();

    const nav = screen.getByRole('navigation', { name: 'Settings scopes' });
    expect(within(nav).queryByText(/^Moved to/)).toBeNull();
    expect(within(nav).queryByRole('button', { name: 'Open Connections' })).toBeNull();
    expect(nav.querySelector('[data-settings-moved]')).toBeNull();
  });

  it('puts the update dot on Look and alerts, where Updates is a band', () => {
    mount({ pageKey: 'app:storage' });

    expect(
      within(screen.getByRole('button', { name: /^Look and alerts/ })).getByRole('img', {
        name: 'Update available',
      }),
    ).toBeDefined();
    expect(screen.queryByRole('button', { name: /^Updates/ })).toBeNull();
  });
});
