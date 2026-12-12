// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { useAppStore as useLiveStore } from '../../../store';
import { useAppShortcuts } from '../../../app/hooks/useAppShortcuts';
import { ProfileRow } from '../../../app/components/ShellLeft/ProfileRow';
import { PageGuideButton } from '../PageGuideButton';
import { SHORTCUTS } from '../../../shared/keyboard/registry';
import { pressShortcut } from '../../../__tests__/helpers/pressKey';
import { pageKeysOf } from '../pageKeysOf';
import { HelpPanel } from '.';

const workspace = aWorkspace({ name: 'Harborline', slug: 'harborline' });

let useAppStore: StoryStore;

const Host = () => {
  const isHelpOpen = useLiveStore((state) => state.isHelpOpen);
  useAppShortcuts({
    armDeleteConfirm: () => undefined,
    openPalette: () => undefined,
    openSettings: () => undefined,
    openNewChat: () => undefined,
    openShortcutHelp: () => undefined,
  });
  return (
    <>
      <PageGuideButton />
      <input aria-label="Notes" />
      <div className="xterm" tabIndex={0} data-testid="terminal" />
      {isHelpOpen ? <HelpPanel /> : null}
    </>
  );
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ db_select: [] });
  useAppStore.setState({
    workspaces: [workspace],
    currentWorkspaceId: workspace.id,
    currentSessionId: null,
    appStudio: null,
  });
});

afterEach(cleanup);

const panel = () => screen.queryByRole('region', { name: /^Help/ });

describe('the Help door', () => {
  it('opens the panel on the ? button and closes it on the next press', () => {
    render(<Host />);
    expect(panel()).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Help' }));
    expect(panel()).not.toBeNull();
    expect(useAppStore.getState().isHelpOpen).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Help' }));
    expect(panel()).toBeNull();
    expect(useAppStore.getState().isHelpOpen).toBe(false);
  });

  it('opens and closes on the ? key outside a text field', () => {
    render(<Host />);

    pressShortcut({ id: 'help.toggle', target: document.body });
    expect(panel()).not.toBeNull();

    pressShortcut({ id: 'help.toggle', target: document.body });
    expect(panel()).toBeNull();
  });

  it('ignores the ? key inside an input', () => {
    render(<Host />);
    const input = screen.getByRole('textbox', { name: 'Notes' });
    input.focus();

    pressShortcut({ id: 'help.toggle', target: input });

    expect(panel()).toBeNull();
    expect(useAppStore.getState().isHelpOpen).toBe(false);
  });

  it('ignores the ? key inside the terminal', () => {
    render(<Host />);
    const terminal = screen.getByTestId('terminal');
    terminal.focus();

    pressShortcut({ id: 'help.toggle', target: terminal });

    expect(panel()).toBeNull();
    expect(useAppStore.getState().isHelpOpen).toBe(false);
  });

  it('lists the keys of the current page from the registry', () => {
    useAppStore.setState({ appStudio: { kind: 'calendar' } });
    render(<Host />);
    fireEvent.click(screen.getByRole('button', { name: 'Help' }));

    const keys = within(screen.getByRole('region', { name: 'Keys on this page' }));
    const ids = pageKeysOf({ place: 'calendar' });
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      expect(keys.getAllByText(SHORTCUTS[id].label).length).toBeGreaterThan(0);
    }
  });

  it('links All shortcuts to the shortcuts page of Settings', () => {
    render(<Host />);
    fireEvent.click(screen.getByRole('button', { name: 'Help' }));

    fireEvent.click(screen.getByRole('button', { name: 'All shortcuts' }));

    expect(useAppStore.getState().appStudio).toMatchObject({
      kind: 'settings',
      focus: { scope: 'app', section: 'shortcuts' },
    });
  });

  it('searches the guides', () => {
    render(<Host />);
    fireEvent.click(screen.getByRole('button', { name: 'Help' }));

    fireEvent.change(screen.getByRole('searchbox', { name: 'Search help' }), {
      target: { value: 'provider' },
    });

    const chapters = within(screen.getByRole('region', { name: 'Chapters' }));
    expect(chapters.getAllByRole('button').length).toBeGreaterThan(0);
  });

  it('marks the ? button while release notes are unseen', () => {
    useAppStore.setState({ changelogSeenHydrated: true, changelogSeenVersion: '0.0.1' });
    render(<Host />);

    const button = screen.getByRole('button', { name: 'Help, new release notes' });
    expect(button.getAttribute('data-mark')).toBe('dot');
  });

  it('marks the ? button while a bug report draft is saved', () => {
    useAppStore.setState({
      bugReportDraft: { ...useAppStore.getState().bugReportDraft, title: 'Retries loop' },
    });
    render(<Host />);

    const button = screen.getByRole('button', { name: 'Help, draft saved' });
    expect(button.getAttribute('data-mark')).toBe('dot');
  });

  it('leaves the ? button unmarked with nothing to say', () => {
    render(<Host />);

    const button = screen.getByRole('button', { name: 'Help' });
    expect(button.hasAttribute('data-mark')).toBe(false);
  });

  it('marks the panel rows only while their reason holds', () => {
    render(<Host />);
    fireEvent.click(screen.getByRole('button', { name: 'Help' }));
    screen.getByRole('button', { name: "What's new" });
    screen.getByRole('button', { name: 'Report a bug' });

    cleanup();
    useAppStore.setState({
      changelogSeenHydrated: true,
      changelogSeenVersion: '0.0.1',
      bugReportDraft: { ...useAppStore.getState().bugReportDraft, title: 'Retries loop' },
    });
    render(<Host />);

    screen.getByRole('button', { name: "What's new, new release notes" });
    screen.getByRole('button', { name: 'Report a bug, draft saved' });
  });

  it('leaves no help entry point in the profile menu', () => {
    render(<ProfileRow />);

    fireEvent.click(screen.getByRole('button', { name: 'Set name' }));

    expect(screen.queryByRole('menuitem')).toBeNull();
    expect(screen.queryByRole('button', { name: /^About / })).toBeNull();
  });

  it('puts no mark on the profile row', () => {
    useAppStore.setState({
      changelogSeenHydrated: true,
      changelogSeenVersion: '0.0.1',
      bugReportDraft: { ...useAppStore.getState().bugReportDraft, title: 'Retries loop' },
    });
    render(<ProfileRow />);

    screen.getByRole('button', { name: 'Set name' });
  });
});
