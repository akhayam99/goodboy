// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../../store/storyHarness';
import { MOCK_SCENES } from '../../../registry';
import { U26S_SETTINGS_TREE_SCENES } from './SettingsTreeScene';

const WAIT = { timeout: 15_000 };

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

type SceneId = keyof typeof U26S_SETTINGS_TREE_SCENES;

type MountParams = {
  readonly id: SceneId;
};

const mount = async ({ id }: MountParams): Promise<HTMLElement> => {
  const Scene = U26S_SETTINGS_TREE_SCENES[id];
  render(<Scene />);
  return screen.findByRole('navigation', { name: 'Settings scopes' }, WAIT);
};

const title = (): string | null => screen.getByRole('heading', { level: 1 }).textContent;

describe('the Settings tree scenes', () => {
  it('registers every scene for the capture', () => {
    expect(Object.keys(U26S_SETTINGS_TREE_SCENES).sort()).toEqual([
      'u26s-bar-iphone-fault',
      'u26s-bar-iphone-live',
      'u26s-bar-iphone-none',
      'u26s-bar-iphone-offline',
      'u26s-bar-iphone-open',
      'u26s-settings-branches',
      'u26s-settings-general',
      'u26s-settings-iphone',
      'u26s-settings-iphone-empty',
      'u26s-settings-iphone-fault',
      'u26s-settings-iphone-get',
      'u26s-settings-iphone-request',
      'u26s-settings-nows',
      'u26s-settings-pair',
      'u26s-settings-storage',
      'u26s-settings-updates',
    ]);
    expect(MOCK_SCENES['u26s-settings-general']).toBe(
      U26S_SETTINGS_TREE_SCENES['u26s-settings-general'],
    );
  });

  it('u26s-settings-general draws the one This Mac group and Look and alerts with its Updates band', async () => {
    const rail = await mount({ id: 'u26s-settings-general' });

    expect(within(rail).queryAllByRole('heading', { level: 2 })).toEqual([]);
    expect(within(rail).getAllByRole('list')).toHaveLength(1);
    expect(title()).toBe('Look and alerts');
    screen.getByRole('heading', { level: 2, name: 'Appearance' });
    screen.getByRole('heading', { level: 2, name: 'Updates' });
  });

  it('u26s-settings-updates opens Look and alerts, where Updates is a band', async () => {
    await mount({ id: 'u26s-settings-updates' });

    expect(title()).toBe('Look and alerts');
    screen.getByRole('switch', { name: 'Download in background' });
    screen.getByRole('button', { name: 'Open' });
  });

  it('u26s-settings-storage keeps the cleanup policy as a row of Worktrees', async () => {
    await mount({ id: 'u26s-settings-storage' });

    expect(title()).toBe('Storage and search');
    const worktrees = await screen.findByRole('region', { name: 'Worktrees' }, WAIT);
    within(worktrees).getByRole('combobox', { name: 'Suggest cleanup after' });
    expect(screen.queryByRole('region', { name: 'Secrets in saved scripts' })).toBeNull();
  });

  it('u26s-settings-iphone lists both iPhones with their state and Pair an iPhone quiet in the header', async () => {
    await mount({ id: 'u26s-settings-iphone' });

    expect(title()).toBe('iPhone');
    const mara = await screen.findByRole('group', { name: "Mara's iPhone" }, WAIT);
    expect(mara.textContent).toMatch(/Live since/);
    expect(screen.getByRole('group', { name: "Noa's iPhone" }).textContent).toMatch(
      /Offline since/,
    );
    screen.getByRole('switch', { name: 'Offer Wi-Fi' });
    expect(
      screen.getByRole('button', { name: 'Pair an iPhone' }).getAttribute('data-variant'),
    ).toBe('secondary');
  });

  it('u26s-settings-iphone-empty says what the iPhone does with one filled button', async () => {
    await mount({ id: 'u26s-settings-iphone-empty' });

    expect(await screen.findByText('See what needs you', undefined, WAIT)).toBeDefined();
    expect(
      screen.getByRole('button', { name: 'Pair an iPhone' }).getAttribute('data-variant'),
    ).toBe('primary');
    expect(screen.queryByRole('region', { name: 'Get Goodboy for iPhone' })).toBeNull();
  });

  it('u26s-settings-iphone-get draws the TestFlight block with a code, four steps and Copy link', async () => {
    const Scene = U26S_SETTINGS_TREE_SCENES['u26s-settings-iphone-get'];
    render(<Scene />);

    const block = await screen.findByRole('region', { name: 'Get Goodboy for iPhone' }, WAIT);
    await waitFor(() => expect(block.querySelector('[data-testflight-qr]')).not.toBeNull(), WAIT);
    expect(within(block).getAllByRole('listitem')).toHaveLength(4);
    within(block).getByRole('button', { name: /Copy link/ });
  });

  it('u26s-settings-pair shows the code with its 60 seconds', async () => {
    await mount({ id: 'u26s-settings-pair' });

    expect(await screen.findByRole('progressbar', undefined, WAIT)).toBeDefined();
    screen.getByText('Allow it here when it asks.');
  });

  it('u26s-settings-iphone-request asks to allow with the verification code', async () => {
    await mount({ id: 'u26s-settings-iphone-request' });

    expect(await screen.findByText('An iPhone wants to pair', undefined, WAIT)).toBeDefined();
    screen.getByText(/482 913/);
    screen.getByRole('button', { name: 'Allow' });
    screen.getByRole('button', { name: 'Deny' });
  });

  it('u26s-settings-iphone-fault explains the failure with Reset pairing', async () => {
    await mount({ id: 'u26s-settings-iphone-fault' });

    expect(await screen.findByText("Pairing isn't available", undefined, WAIT)).toBeDefined();
    screen.getByRole('button', { name: 'Reset pairing' });
  });

  it.each([
    ['u26s-bar-iphone-none', 'none'],
    ['u26s-bar-iphone-live', 'live'],
    ['u26s-bar-iphone-offline', 'offline'],
    ['u26s-bar-iphone-fault', 'fault'],
  ] as const)('%s draws the iPhone row of the Now popover as %s', async (id, state) => {
    await mount({ id });

    await waitFor(() => expect(screen.queryByTestId(`iphone-entry-${state}`)).not.toBeNull(), WAIT);
  });

  it('u26s-bar-iphone-open opens the Now popover on the iPhone row', async () => {
    await mount({ id: 'u26s-bar-iphone-open' });

    const panel = await screen.findByRole('dialog', { name: 'Now' }, WAIT);
    within(panel).getByRole('button', { name: 'iPhone, Live' });
  });

  it('u26s-settings-branches opens Rules, Branches on the Workspace page with settings only', async () => {
    const Scene = U26S_SETTINGS_TREE_SCENES['u26s-settings-branches'];
    render(<Scene />);

    await screen.findByRole('region', { name: 'After merge' }, WAIT);
    expect(screen.queryByRole('button', { name: 'Check again' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Branches' })).toBeNull();
  });

  it('u26s-settings-nows draws only This Mac, with no line about a workspace', async () => {
    const rail = await mount({ id: 'u26s-settings-nows' });

    expect(within(rail).getAllByRole('list')).toHaveLength(1);
    expect(screen.queryByText('Open a workspace to see its settings.')).toBeNull();
  });
});
