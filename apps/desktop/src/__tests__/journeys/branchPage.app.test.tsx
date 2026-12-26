// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import { escapeLadder } from '../../features/session/escapeLadder';
import { BOARD_PLACE } from '../../store/slices/navigation/place';
import { captureLocation } from '../../store/slices/navigation/captureLocation';
import {
  WAIT,
  boot,
  clickBackArrow,
  click,
  findSection,
  installNavigationHooks,
  installStoryBridge,
  openBranchFiles,
  sectionLabels,
  settle,
  useAppStore,
} from '../surfaces/navigation-flows/harness';

installNavigationHooks();
installStoryBridge();

const viewOf = () => {
  const { place } = captureLocation({ state: useAppStore.getState() });
  if (place.at !== 'session') {
    throw new Error('the place is not a session');
  }
  return place.view;
};

const branchTabNow = (): string | null => {
  const { target } = viewOf();
  return target?.kind === 'branch' ? target.tab : null;
};

const backButton = (): HTMLElement => screen.getByRole('button', { name: /^Back to (?!app)/ });

const sessionTabNames = (): ReadonlyArray<string> =>
  within(screen.getByRole('tablist', { name: 'Session pages' }))
    .getAllByRole('tab')
    .map((tab) => (tab.textContent ?? '').replace(/\d+$/, ''));

const hasFilesRail = (): boolean => screen.queryByRole('button', { name: /^All files/ }) !== null;

const pressEsc = async (): Promise<void> => {
  act(() => escapeLadder({}));
  await settle();
};

describe('journey: the branch page, its tabs and its files rail', () => {
  it('lists the branch tabs in order and draws the files rail on Changes only', async () => {
    await boot({ seed: 'pr' });

    await openBranchFiles();

    expect(sectionLabels()).toEqual([
      'Pull request',
      'Changes',
      'Comments',
      'Checks',
      'Commits',
      'Runs',
    ]);
    await click(await findSection(/^Changes/));
    expect(branchTabNow()).toBe('files');
    expect(hasFilesRail()).toBe(true);

    await click(await findSection(/^Commits/));
    expect(branchTabNow()).toBe('commits');
    expect(hasFilesRail()).toBe(false);

    await click(await findSection(/^Runs/));
    expect(branchTabNow()).toBe('work');
    expect(hasFilesRail()).toBe(false);

    await click(await findSection(/^Changes/));
    expect(branchTabNow()).toBe('files');
    expect(hasFilesRail()).toBe(true);
  });

  it('says on the back button the tab it was opened from, and lands on it', async () => {
    await boot({ seed: 'pr' });
    await openBranchFiles();

    expect(viewOf().lens).toBe('branch');
    expect(backButton().textContent).toBe('Back to Context');
    expect(screen.queryByRole('tablist', { name: 'Session pages' })).toBeNull();

    await click(backButton());

    expect(viewOf().target).toBeNull();
    expect(viewOf().lens).toBe('context');
    expect(sessionTabNames()).toEqual(['Overview', 'Runs', 'Artifacts', 'Context']);
    expect(hasFilesRail()).toBe(false);
  });

  it('goes back on Esc, the tab edits in place so one Esc is enough', async () => {
    await boot({ seed: 'pr' });
    await openBranchFiles();
    await click(await findSection(/^Commits/));
    await click(await findSection(/^Runs/));
    await click(await findSection(/^Changes/));

    await pressEsc();

    expect(viewOf().target).toBeNull();
    expect(viewOf().lens).toBe('context');
  });

  it('crosses the session tabs one by one and keeps exactly one tab selected', async () => {
    await boot({ seed: 'pr' });
    const tabs = within(screen.getByRole('tablist', { name: 'Session pages' }));

    for (const label of [/^Runs/, /^Artifacts/, /^Context/, /^Overview/]) {
      await click(tabs.getByRole('tab', { name: label }));
      const selected = tabs
        .getAllByRole('tab')
        .filter((tab) => tab.getAttribute('aria-selected') === 'true');
      expect(selected).toHaveLength(1);
      expect(selected[0]?.textContent).toMatch(label);
    }
    expect(viewOf().lens).toBeNull();
  });
});

describe('journey: the branch page head', () => {
  it('holds the back button, the title row and the tabs in one head, and no session name', async () => {
    await boot({ seed: 'pr' });

    await openBranchFiles();

    const heads = document.querySelectorAll<HTMLElement>('[data-session-head]');
    expect(heads).toHaveLength(1);
    const head = heads[0];
    if (head === undefined) {
      throw new Error('no session head');
    }
    const slot = head.querySelector<HTMLElement>('[data-session-head-page]');
    expect(slot).not.toBeNull();
    expect(head.querySelectorAll('[data-slot="back"]')).toHaveLength(1);
    expect(within(head).queryByTestId('overview-title')).toBeNull();
    expect(slot?.querySelectorAll('[data-slot="pane-title-row"]')).toHaveLength(1);
    expect(slot?.querySelector('[role="tablist"]')).not.toBeNull();
    const outside = [...document.querySelectorAll('[data-slot="pane-title-row"]')].filter(
      (row) =>
        !head.contains(row) &&
        row.closest('.invisible, [inert], [hidden], [style*="display: none"]') === null,
    );
    expect(outside).toEqual([]);
  });
});

describe('journey: the board opens a session', () => {
  it('goes from the board to a session row, onto its Overview tab, and Back returns to the board', async () => {
    await boot({ seed: 'pr' });
    const sessionId = useAppStore.getState().currentSessionId;
    act(() => useAppStore.getState().navigate({ to: BOARD_PLACE }));
    await settle();
    expect(captureLocation({ state: useAppStore.getState() }).place.at).toBe('board');

    const row = screen
      .getAllByRole('article')
      .find((card) => card.getAttribute('data-select-id') !== sessionId)
      ?.querySelector<HTMLElement>('button[aria-pressed]');
    if (row == null) {
      throw new Error('the board draws no row for another session');
    }
    await click(row);

    const { place } = captureLocation({ state: useAppStore.getState() });
    expect(place.at).toBe('session');
    expect(place.at === 'session' && place.sessionId !== sessionId).toBe(true);
    expect(sessionTabNames()).toEqual(['Overview', 'Runs', 'Artifacts', 'Context']);

    await clickBackArrow();
    expect(captureLocation({ state: useAppStore.getState() }).place.at).toBe('board');
  });
});
