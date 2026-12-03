// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () => {
  const { sceneInvoke } = await import('../../../../../test/sceneInvoke');
  return { invoke: vi.fn((command: string, args?: unknown) => sceneInvoke({ command, args })) };
});
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { selectIsAskOpen } from '../../../../../store/slices/ask/selectIsAskOpen';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { ToastProvider } from '../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { clearSceneInvoke } from '../../../../../test/sceneInvoke';
import { MOCK_SCENES } from '../../registry';
import { SESSION_ID } from '../activityRunSeed';
import { U25_C03_PANE_SCENES } from './c03-panes';

const SETTLE_MS = 2_000;

type SceneName = keyof typeof U25_C03_PANE_SCENES;

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
  await import('../../../../../features/terminal/components/TerminalDrawer');
  await import('../../../../../features/session/ask/components/AskPane');
  await import('../../../../../features/scripts/components/SessionScriptsDrawer');
  await import('../../../../../features/scripts/components/ScriptRunDrawer');
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  clearSceneInvoke();
});

const mount = async (name: SceneName): Promise<void> => {
  const Scene = U25_C03_PANE_SCENES[name];
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
  });
  expect(screen.queryByText('Something went wrong')).toBeNull();
};

const cluster = (): HTMLElement => screen.getByRole('toolbar', { name: 'Tools' });

const pressed = (): ReadonlyArray<string> =>
  within(cluster())
    .getAllByRole('button')
    .filter((button) => button.getAttribute('aria-pressed') === 'true')
    .map((button) => button.getAttribute('aria-label') ?? button.textContent ?? '');

describe('c03 session tools scenes', () => {
  it('registers every scene with the mock scene registry', () => {
    for (const name of Object.keys(U25_C03_PANE_SCENES)) {
      expect(MOCK_SCENES[name]).toBeDefined();
    }
  });

  it('shows the cluster at rest with nothing open', async () => {
    await mount('c03-panes-closed');
    expect(useAppStore.getState().drawer).toBeNull();
    expect(pressed()).toEqual([]);
  });

  it('opens Ask as a dock tool of the session', async () => {
    await mount('c03-panes-ask');
    expect(useAppStore.getState().drawer?.kind).toBe('ask');
    expect(selectIsAskOpen({ state: useAppStore.getState(), sessionId: SESSION_ID })).toBe(true);
    await vi.waitFor(() => screen.getByRole('region', { name: 'Ask' }));
    expect(pressed()).toEqual(['Ask']);
  });

  it('opens the terminal on the worktree this session last used, with the scope picker', async () => {
    await mount('c03-panes-terminal');
    expect(useAppStore.getState().drawer?.kind).toBe('terminal');
    expect(pressed()).toEqual(['Terminal, 2 running']);
    expect(screen.getByRole('combobox', { name: 'Terminal folder' }).textContent).toBe(
      'payments-api · hl/fix-duplicate-credit· payments-api-backfill',
    );
  });

  it('opens a file from the file list as a reader', async () => {
    await mount('c03-panes-explore-file');
    expect(useAppStore.getState().drawer?.kind).toBe('explore-file');
    expect(pressed()).toEqual([]);
    expect(document.querySelector('[data-shell-rail]')).not.toBeNull();
  });

  it('opens Scripts and a script output with the way back', async () => {
    await mount('c03-panes-scripts');
    expect(screen.getByRole('region', { name: 'Scripts' })).toBeDefined();
    cleanup();
    await resetStoryStore();
    await mount('c03-panes-script-output');
    expect(screen.getByRole('button', { name: 'Back to scripts' })).toBeDefined();
  });

  it('opens Context as a tab', async () => {
    await mount('c03-panes-context');
    expect(useAppStore.getState().drawer).toBeNull();
    expect(useAppStore.getState().activeLens[SESSION_ID]).toBe('context');
    screen.getByRole('region', { name: 'Context' });
    expect(pressed()).toEqual([]);
  });

  it('keeps the tools in the drawer container on the window edge, not in the page tabs, and no page header holds a pane toggle', async () => {
    await mount('c03-panes-closed');
    const tabs = screen.getByRole('tablist', { name: 'Session pages' });
    expect(within(tabs).queryByRole('toolbar', { name: 'Tools' })).toBeNull();
    const frame = tabs.closest('[data-session-frame]');
    const tools = screen.getByRole('toolbar', { name: 'Tools' });
    expect(frame?.contains(tools)).toBe(false);
    expect(tools.closest('[data-drawer-main]')).toBeNull();
    expect(tools.closest('[data-container="drawer"]')).not.toBeNull();
    expect(tools.closest('[data-drawer-edge]')?.nextElementSibling).toBeNull();
    const headers = [...document.querySelectorAll('[data-slot="pane-title-row"]')];
    expect(headers.length).toBeGreaterThan(0);
    expect(
      headers.filter((header) => header.querySelector('[data-testid^="pane-toggle-"]')),
    ).toEqual([]);
  });

  it('keeps the five tools on the rail with the open one pressed', async () => {
    await mount('c03-panes-terminal');
    const icons = within(cluster()).getAllByRole('button');
    expect(icons.map((icon) => icon.getAttribute('aria-label')?.split(',')[0])).toEqual([
      'Terminal',
      'Browser',
      'Scripts',
      'Ports',
      'Ask',
    ]);
    expect(icons.map((icon) => icon.getAttribute('aria-pressed'))).toEqual([
      'true',
      'false',
      'false',
      'false',
      'false',
    ]);
  });

  it('c03-panes-scripts opens its pane, never the closed layout, with Scripts lit on the rail', async () => {
    await mount('c03-panes-scripts');
    expect(useAppStore.getState().drawer).not.toBeNull();
    expect(pressed()).toEqual(['Scripts']);
  });
});
