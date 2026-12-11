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
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { brandId, type SessionId } from '@goodboy/types';
import { SETTING_PROFILE_NAME } from '../../../features/settings/settings';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import {
  harborline,
  seedColumn,
  sessionOf,
} from '../../../features/workspace/testing/sessionColumn';
import { shortcutGlyphs } from '../../../shared/keyboard/registry';
import { shellArrangement } from '../../shellArrangement';
import type { ColumnPlace } from '../../../shared/navigation/columnPlace';
import type { ColumnActions } from './columnDoors';
import { ShellLeft } from '.';

let useAppStore: StoryStore;

const ARRANGEMENT = shellArrangement({ hasWorkspace: true });

const open = sessionOf({ goal: 'Fix webhook retries', lastOpenedAt: '2026-10-06T09:00:00.000Z' });

const OPEN_ID = brandId<SessionId>({ value: open.id });

const actionsOf = (): ColumnActions => ({
  openHome: vi.fn(),
  openBoard: vi.fn(),
  openInbox: vi.fn(),
  openChat: vi.fn(),
  openWorkflows: vi.fn(),
  openNewChat: vi.fn(),
  openConnections: vi.fn(),
  openCalendar: vi.fn(),
  openImpact: vi.fn(),
  openSettings: vi.fn(),
  openChangelog: vi.fn(),
  openGuide: vi.fn(),
});

type MountParams = {
  readonly actions?: ColumnActions;
  readonly currentSessionId?: SessionId | null;
  readonly placeOverride?: ColumnPlace;
  readonly isBoardOpen?: boolean;
};

const mount = ({
  actions = actionsOf(),
  currentSessionId = null,
  placeOverride,
  isBoardOpen = false,
}: MountParams) => {
  seedColumn({ store: useAppStore, sessions: [open], currentSessionId });
  useAppStore.setState({ openBoardWorkspaceId: isBoardOpen ? harborline.id : null });
  render(
    <ShellLeft
      arrangement={ARRANGEMENT}
      workspaceId={harborline.id}
      actions={actions}
      {...(placeOverride !== undefined && { placeOverride })}
    />,
  );
  return actions;
};

const rail = () => screen.getByRole('navigation', { name: 'Places' });

const wordsOf = (): ReadonlyArray<string> =>
  Array.from(rail().querySelectorAll('button'), (item) => item.getAttribute('aria-label') ?? '');

const itemIds = (): ReadonlyArray<string> =>
  Array.from(
    rail().querySelectorAll('[data-shell-rail-item]'),
    (item) => item.getAttribute('data-shell-rail-item') ?? '',
  );

const current = (): ReadonlyArray<string> =>
  Array.from(
    rail().querySelectorAll('[aria-current="page"]'),
    (item) => item.getAttribute('data-shell-rail-item') ?? '',
  );

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('the sidebar', () => {
  it('draws the workspace head, New session, the places, Pinned, then Accounts, Settings and the profile', () => {
    mount({});

    expect(rail().getAttribute('data-shell-rail')).toBe('sidebar');
    expect(rail().style.width).toBe('232px');
    expect(wordsOf()).toEqual([
      'Switch workspace: Harborline',
      'New session',
      'Board',
      'Tasks',
      'Chat',
      'Calendar',
      'Sessions',
      'Accounts',
      'Settings',
      'Set name',
    ]);
    expect(within(rail()).queryByRole('button', { name: /Monitoring/ })).toBeNull();
  });

  it('names the sections of the sidebar', () => {
    mount({});

    within(rail()).getByRole('group', { name: 'Places' });
    within(rail()).getByRole('group', { name: 'Pinned' });
  });

  it('opens every place through its own action, once', () => {
    const actions = mount({ placeOverride: 'settings' });
    const routes: ReadonlyArray<readonly [string, keyof ColumnActions]> = [
      ['Board', 'openBoard'],
      ['Tasks', 'openInbox'],
      ['Chat', 'openChat'],
      ['Calendar', 'openCalendar'],
      ['Accounts', 'openConnections'],
    ];

    routes.forEach(([name]) => fireEvent.click(within(rail()).getByRole('button', { name })));

    routes.forEach(([, action]) => expect(actions[action]).toHaveBeenCalledOnce());
  });

  it('opens Settings from the foot', () => {
    const actions = mount({});

    fireEvent.click(within(rail()).getByRole('button', { name: 'Settings' }));

    expect(actions.openSettings).toHaveBeenCalledOnce();
  });

  it('keeps the Board lit while a session is open, and a click on it goes to the Board', () => {
    const actions = mount({ currentSessionId: OPEN_ID });

    expect(current()).toEqual(['board']);
    fireEvent.click(within(rail()).getByRole('button', { name: 'Board' }));
    expect(actions.openBoard).toHaveBeenCalledOnce();
  });

  it('does nothing on a click of the Board while the Board is open', () => {
    const actions = mount({ isBoardOpen: true });

    expect(current()).toEqual(['board']);
    fireEvent.click(within(rail()).getByRole('button', { name: 'Board' }));
    expect(actions.openBoard).not.toHaveBeenCalled();
  });

  it('moves the light to the place a page opens over the session', () => {
    mount({ currentSessionId: OPEN_ID, placeOverride: 'chat' });

    expect(current()).toEqual(['chat']);
  });

  it('follows the session out: closing it leaves Home, so no place is lit', () => {
    mount({ currentSessionId: OPEN_ID });

    act(() => {
      useAppStore.setState({ currentSessionId: null });
    });

    expect(current()).toEqual([]);
  });

  it('reaches Home, Workflows and Impact from the workspace head', () => {
    const actions = mount({});

    fireEvent.click(within(rail()).getByRole('button', { name: /Switch workspace/ }));
    fireEvent.click(screen.getByTestId('workspace-door-home'));
    fireEvent.click(within(rail()).getByRole('button', { name: /Switch workspace/ }));
    fireEvent.click(screen.getByTestId('workspace-door-workflows'));
    fireEvent.click(within(rail()).getByRole('button', { name: /Switch workspace/ }));
    fireEvent.click(screen.getByTestId('workspace-door-impact'));

    expect(actions.openHome).toHaveBeenCalledOnce();
    expect(actions.openWorkflows).toHaveBeenCalledOnce();
    expect(actions.openImpact).toHaveBeenCalledOnce();
  });

  it('shows only the foot outside a workspace', () => {
    seedColumn({ store: useAppStore, sessions: [] });
    render(
      <ShellLeft
        arrangement={shellArrangement({ hasWorkspace: false })}
        workspaceId={null}
        actions={actionsOf()}
      />,
    );

    expect(itemIds()).toEqual(['settings', 'profile']);
  });
});

describe('the pinned sessions', () => {
  it('lists the open session as a guest when it is not pinned', () => {
    mount({ currentSessionId: OPEN_ID });

    const guest = rail().querySelector('[data-pinned-row="guest"]');
    expect(guest?.textContent).toContain('Fix webhook retries');
  });

  it('lists a pinned session with its readable title', () => {
    useAppStore.setState({ sessionPins: { [harborline.id]: [{ id: OPEN_ID, at: 1 }] } });
    mount({});

    const pinned = rail().querySelector('[data-pinned-row="pinned"]');
    expect(pinned?.textContent).toContain('Fix webhook retries');
  });
});

describe('the profile row', () => {
  it('asks to set a name and draws a neutral glyph, never initials', () => {
    mount({});

    const row = within(rail()).getByRole('button', { name: 'Set name' });
    expect(row.querySelector('svg')).not.toBeNull();
    expect(row.textContent).toBe('Set name');
  });

  it('shows the name the user saved', () => {
    useAppStore.setState({ settings: { [SETTING_PROFILE_NAME]: 'Mara' } });
    mount({});

    within(rail()).getByRole('button', { name: 'Mara' });
  });

  it('saves the name typed in its menu', async () => {
    mount({});

    fireEvent.click(within(rail()).getByRole('button', { name: 'Set name' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Your name' }), {
      target: { value: 'Mara' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    });

    expect(useAppStore.getState().settings[SETTING_PROFILE_NAME]).toBe('Mara');
  });

  it('opens the Guide and the changelog from the same menu', () => {
    const actions = mount({});

    fireEvent.click(within(rail()).getByRole('button', { name: 'Set name' }));
    fireEvent.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: /Guide/ }));
    fireEvent.click(within(rail()).getByRole('button', { name: 'Set name' }));
    fireEvent.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: /What's new/ }));

    expect(actions.openGuide).toHaveBeenCalledOnce();
    expect(actions.openChangelog).toHaveBeenCalledOnce();
  });

  it('opens the shortcuts page and the report sheet from the same menu', () => {
    mount({});
    const onReport = vi.fn();
    window.addEventListener('goodboy:open-report-sheet', onReport);

    fireEvent.click(within(rail()).getByRole('button', { name: 'Set name' }));
    fireEvent.click(
      within(screen.getByRole('menu')).getByRole('menuitem', { name: /Keyboard shortcuts/ }),
    );
    fireEvent.click(within(rail()).getByRole('button', { name: 'Set name' }));
    fireEvent.click(
      within(screen.getByRole('menu')).getByRole('menuitem', { name: /Report a bug/ }),
    );

    window.removeEventListener('goodboy:open-report-sheet', onReport);
    expect(useAppStore.getState().appStudio).toMatchObject({
      kind: 'settings',
      focus: { scope: 'app', section: 'shortcuts' },
    });
    expect(onReport).toHaveBeenCalledOnce();
  });

  it('puts a dot on the row while the installed release has unread notes', () => {
    mount({});
    act(() => {
      useAppStore.setState({ changelogSeenHydrated: true, changelogSeenVersion: '0.0.1' });
    });

    within(rail()).getByRole('button', { name: 'Set name, new release notes' });
  });

  it('names a saved bug report draft on the row', () => {
    mount({});

    act(() => {
      useAppStore.setState({
        bugReportDraft: { ...useAppStore.getState().bugReportDraft, title: 'Retries loop' },
      });
    });

    within(rail()).getByRole('button', { name: 'Set name, draft saved' });
  });
});

describe('the update mark', () => {
  it('stands between Settings and the profile while an update waits', () => {
    mount({});
    act(() => {
      useAppStore.setState({ updaterStatus: 'available', updateVersion: '0.40.1' });
    });

    expect(itemIds().slice(-3)).toEqual(['settings', 'update', 'profile']);
  });

  it('goes away once the update is gone', () => {
    mount({});
    act(() => {
      useAppStore.setState({ updaterStatus: 'available', updateVersion: '0.40.1' });
    });
    act(() => {
      useAppStore.setState({ updaterStatus: 'uptodate', updateVersion: null });
    });

    expect(rail().querySelector('[data-shell-rail-item="update"]')).toBeNull();
  });
});

describe('the marks the places carry', () => {
  it('dots Tasks with the arrivals of the workspace and names how many', () => {
    useAppStore.setState({
      taskNewKeys: { [harborline.id]: ['linear:issue:412', 'github:pr:57'] },
    });
    mount({});

    within(rail()).getByRole('button', { name: 'Tasks, 2 new' });
  });
});

describe('New session in the sidebar', () => {
  it('sits right under the workspace selector with its chord, and asks for a new session', () => {
    const spy = vi.fn();
    window.addEventListener('goodboy:new-session', spy);
    mount({});

    const row = within(rail()).getByRole('button', { name: 'New session' });
    const labels = wordsOf();

    expect(labels.indexOf('New session')).toBe(labels.indexOf('Switch workspace: Harborline') + 1);
    expect(row.querySelector('kbd')?.textContent).toBe(shortcutGlyphs('session.new'));
    fireEvent.click(row);

    expect(spy).toHaveBeenCalledOnce();
    window.removeEventListener('goodboy:new-session', spy);
  });
});
