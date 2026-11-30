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
import { SHELL_RAIL_FOOT_PX } from '@goodboy/ui';
import { APP_VERSION } from '../../../shared/lib/appVersion';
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
import { shellArrangement } from '../../shellArrangement';
import { EMPTY_SESSION_DRAFT } from '../../../store/slices/sessionDraft/state';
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
  openMonitoring: vi.fn(),
  openImpact: vi.fn(),
  openSettings: vi.fn(),
  openChangelog: vi.fn(),
  openGuide: vi.fn(),
});

type MountParams = {
  readonly actions?: ColumnActions;
  readonly currentSessionId?: SessionId | null;
  readonly placeOverride?: ColumnPlace;
};

const mount = ({ actions = actionsOf(), currentSessionId = null, placeOverride }: MountParams) => {
  seedColumn({ store: useAppStore, sessions: [open], currentSessionId });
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
  Array.from(rail().querySelectorAll('[data-slot="rail-word"]'), (word) => word.textContent ?? '');

const current = (): ReadonlyArray<string> =>
  Array.from(
    rail().querySelectorAll('[aria-current="page"]'),
    (item) => item.getAttribute('data-shell-rail-item') ?? '',
  );

type WidthParams = {
  readonly width: number;
};

const stubWindowWidth = ({ width }: WidthParams) => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: width <= Number.parseFloat(query.replace('(max-width:', '')),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubWindowWidth({ width: 1440 });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('the places rail', () => {
  it('draws the workspace, New, then the places in three groups, ending with Settings and Help, at 64px with a word under each', () => {
    mount({});

    expect(rail().style.width).toBe('64px');
    expect(wordsOf()).toEqual([
      'Harborline',
      'New',
      'Home',
      'Board',
      'Tasks',
      'Chat',
      'Calendar',
      'Workflows',
      'Impact',
      'Accounts',
      'Settings',
      'Help',
    ]);
    expect(within(rail()).queryByRole('button', { name: /Ports/ })).toBeNull();
    within(rail()).getByRole('button', { name: 'Accounts' });
  });

  it('splits the places into every day, reference and set up with a break, never a line', () => {
    mount({});
    const sequence = Array.from(
      rail().querySelectorAll('[data-shell-rail-item], [data-rail-break]'),
      (item) =>
        item.getAttribute('data-shell-rail-item') ??
        `break:${item.getAttribute('data-rail-break')}`,
    );

    expect(sequence).toEqual([
      'workspace',
      'new',
      'home',
      'board',
      'inbox',
      'chat',
      'calendar',
      'break:reference',
      'workflows',
      'impact',
      'break:setup',
      'connections',
      'settings',
      'help',
    ]);
    expect(rail().querySelector('hr, [role="separator"]')).toBeNull();
  });

  it('mutes the reference group and no other place', () => {
    mount({});
    const faint = (id: string): boolean =>
      (rail().querySelector(`[data-shell-rail-item="${id}"]`)?.className ?? '').includes(
        'text-faint-foreground',
      );

    expect(['workflows', 'impact'].map(faint)).toEqual([true, true]);
    expect(['home', 'board', 'inbox', 'chat', 'calendar', 'connections'].map(faint)).toEqual([
      false,
      false,
      false,
      false,
      false,
      false,
    ]);
  });

  it.each([
    ['Chat', 'Chat. Ask about the workspace without starting a session.'],
    ['Workflows', 'Workflows. How agents work: recipes, and what every run starts with.'],
    ['Settings', 'Settings. How Goodboy behaves on this Mac and in this workspace.'],
    ['Help', "Help. Guide, what's new, shortcuts, report a bug."],
  ])('shows the name and the meaning of %s in its tooltip', (name, expected) => {
    mount({});
    const button = within(rail()).getByRole('button', { name });
    vi.useFakeTimers();
    fireEvent.mouseEnter(button);
    act(() => {
      vi.advanceTimersByTime(400);
    });
    vi.useRealTimers();

    expect(screen.getByRole('tooltip').textContent).toContain(expected);
  });

  it('opens the workspace popover from the mark at the top of the rail and from its chord', () => {
    mount({});
    const mark = within(rail()).getByRole('button', { name: 'Switch workspace: Harborline' });

    expect(rail().querySelector('[data-shell-rail-item]')).toBe(mark);
    expect(mark.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(mark);
    expect(mark.getAttribute('aria-expanded')).toBe('true');
    screen.getByRole('dialog', { name: 'Switch or open a workspace' });
    fireEvent.click(mark);
    expect(mark.getAttribute('aria-expanded')).toBe('false');

    act(() => {
      window.dispatchEvent(new CustomEvent('goodboy:open-workspace-switcher'));
    });
    expect(mark.getAttribute('aria-expanded')).toBe('true');
  });

  it('drops to 44px icons under a 1100px window, every place still named', () => {
    stubWindowWidth({ width: 1024 });
    mount({});

    expect(rail().style.width).toBe('44px');
    expect(wordsOf()).toEqual([]);
    within(rail()).getByRole('button', { name: 'Accounts' });
    within(rail()).getByRole('button', { name: 'Impact' });
  });

  it('opens every place through its own action, once', () => {
    const actions = mount({ placeOverride: 'settings' });
    const routes: ReadonlyArray<readonly [string, keyof ColumnActions]> = [
      ['Board', 'openBoard'],
      ['Tasks', 'openInbox'],
      ['Workflows', 'openWorkflows'],
      ['Chat', 'openChat'],
      ['Calendar', 'openCalendar'],
      ['Accounts', 'openConnections'],
      ['Impact', 'openImpact'],
    ];

    routes.forEach(([name]) => fireEvent.click(within(rail()).getByRole('button', { name })));

    routes.forEach(([, action]) => expect(actions[action]).toHaveBeenCalledOnce());
    expect(actions.openMonitoring).not.toHaveBeenCalled();
  });

  it('asks for a new session from New and opens Settings from the foot', () => {
    const actions = mount({});
    const onNew = vi.fn();
    window.addEventListener('goodboy:new-session', onNew);

    fireEvent.click(within(rail()).getByRole('button', { name: 'New session' }));
    fireEvent.click(within(rail()).getByRole('button', { name: 'Settings' }));

    window.removeEventListener('goodboy:new-session', onNew);
    expect(onNew).toHaveBeenCalledOnce();
    expect(actions.openSettings).toHaveBeenCalledOnce();
  });

  it('keeps the Board lit while a session is open, and a click on it goes to the Board', () => {
    const actions = mount({ currentSessionId: OPEN_ID });

    expect(current()).toEqual(['board']);
    fireEvent.click(within(rail()).getByRole('button', { name: 'Board' }));
    expect(actions.openBoard).toHaveBeenCalledOnce();
  });

  it('does nothing on a click of the Board while the Board is open', () => {
    const actions = mount({});

    expect(current()).toEqual(['board']);
    fireEvent.click(within(rail()).getByRole('button', { name: 'Board' }));
    expect(actions.openBoard).not.toHaveBeenCalled();
  });

  it('moves the light to the place a page opens over the session', () => {
    mount({ currentSessionId: OPEN_ID, placeOverride: 'chat' });

    expect(current()).toEqual(['chat']);
  });

  it('follows the session out: closing it leaves the Board lit', () => {
    mount({ currentSessionId: OPEN_ID });

    act(() => {
      useAppStore.setState({ currentSessionId: null });
    });

    expect(current()).toEqual(['board']);
  });

  it('ends the rail with Settings and Help, in that order, with no Report item', () => {
    mount({});

    const foot = Array.from(rail().querySelectorAll('[data-shell-rail-item]'), (item) =>
      item.getAttribute('data-shell-rail-item'),
    ).slice(-2);
    expect(foot).toEqual(['settings', 'help']);
    expect(rail().querySelector('[data-shell-rail-item="report"]')).toBeNull();
  });

  it('draws Help as the 32px brand tile in a button named Help, with the word under it', () => {
    mount({});
    const help = within(rail()).getByRole('button', { name: 'Help' });
    const tile = help.querySelector<HTMLElement>('[data-brand-tile]');

    expect(help.querySelector('[data-rail-signature]')).not.toBeNull();
    expect(tile?.style.width).toBe('32px');
    expect(tile?.style.height).toBe('32px');
    expect(help.getAttribute('aria-haspopup')).toBe('menu');
    expect(wordsOf().at(-1)).toBe('Help');
    expect(help.querySelector('[data-unseen-release]')).toBeNull();
  });

  it('closes the rail with Help, its foot one rail edge above the content sheet bottom', () => {
    mount({});
    const help = within(rail()).getByRole('button', { name: 'Help' });

    expect(rail().lastElementChild?.contains(help)).toBe(true);
    expect(rail().style.paddingBottom).toBe(`${SHELL_RAIL_FOOT_PX}px`);
  });

  it('reaches Help with the arrow keys, after Settings', () => {
    mount({});
    const settings = within(rail()).getByRole('button', { name: 'Settings' });
    settings.focus();

    fireEvent.keyDown(settings, { key: 'ArrowDown' });

    expect(document.activeElement).toBe(within(rail()).getByRole('button', { name: 'Help' }));
  });

  it('opens a menu from Help with the Guide, What is new, Keyboard shortcuts and Report a bug', () => {
    const actions = mount({});

    fireEvent.click(within(rail()).getByRole('button', { name: 'Help' }));

    const menu = screen.getByRole('menu');
    const items = within(menu).getAllByRole('menuitem');

    expect(items).toHaveLength(4);
    ['Guide', "What's new", 'Keyboard shortcuts', 'Report a bug'].forEach((label, index) =>
      expect(items[index]?.textContent?.startsWith(label)).toBe(true),
    );
    Object.values(actions).forEach((action) => expect(action).not.toHaveBeenCalled());
  });

  it("opens the Guide and What's new from the Help menu through their own actions", () => {
    const actions = mount({});

    fireEvent.click(within(rail()).getByRole('button', { name: 'Help' }));
    fireEvent.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: /Guide/ }));
    fireEvent.click(within(rail()).getByRole('button', { name: 'Help' }));
    fireEvent.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: /What's new/ }));

    expect(actions.openGuide).toHaveBeenCalledOnce();
    expect(actions.openChangelog).toHaveBeenCalledOnce();
  });

  it('opens the shortcuts page and the report sheet from the Help menu', () => {
    mount({});
    const settingsDetails: Array<unknown> = [];
    const onSettings = vi.fn((event: Event) => {
      settingsDetails.push(event instanceof CustomEvent ? event.detail : null);
    });
    const onReport = vi.fn();
    window.addEventListener('goodboy:open-settings', onSettings);
    window.addEventListener('goodboy:open-report-sheet', onReport);

    fireEvent.click(within(rail()).getByRole('button', { name: 'Help' }));
    fireEvent.click(
      within(screen.getByRole('menu')).getByRole('menuitem', { name: /Keyboard shortcuts/ }),
    );
    fireEvent.click(within(rail()).getByRole('button', { name: 'Help' }));
    fireEvent.click(
      within(screen.getByRole('menu')).getByRole('menuitem', { name: /Report a bug/ }),
    );

    window.removeEventListener('goodboy:open-settings', onSettings);
    window.removeEventListener('goodboy:open-report-sheet', onReport);
    expect(onSettings).toHaveBeenCalledOnce();
    expect(settingsDetails[0]).toMatchObject({
      scope: 'app',
      section: 'shortcuts',
    });
    expect(onReport).toHaveBeenCalledOnce();
  });

  it('puts a dot on Help while the installed release has unread notes, and drops it once read', () => {
    mount({});
    act(() => {
      useAppStore.setState({ changelogSeenHydrated: true, changelogSeenVersion: '0.0.1' });
    });

    const help = within(rail()).getByRole('button', { name: 'Help, new release notes' });
    expect(help.querySelector('[data-unseen-release]')).not.toBeNull();

    act(() => {
      useAppStore.setState({ changelogSeenVersion: APP_VERSION });
    });

    expect(within(rail()).getByRole('button', { name: 'Help' })).toBe(help);
    expect(help.querySelector('[data-unseen-release]')).toBeNull();
  });

  it('shows no dot before the seen release is read, or on a fresh install', () => {
    mount({});
    act(() => {
      useAppStore.setState({ changelogSeenHydrated: false, changelogSeenVersion: '0.0.1' });
    });
    expect(rail().querySelector('[data-unseen-release]')).toBeNull();

    act(() => {
      useAppStore.setState({ changelogSeenHydrated: true, changelogSeenVersion: null });
    });
    expect(rail().querySelector('[data-unseen-release]')).toBeNull();
  });

  it('names a saved bug report draft on Help', () => {
    mount({});

    act(() => {
      useAppStore.setState({
        bugReportDraft: { ...useAppStore.getState().bugReportDraft, title: 'Retries loop' },
      });
    });

    within(rail()).getByRole('button', { name: 'Help, draft saved' });
  });

  it('puts the update mark above Help while an update waits, and keeps Help', () => {
    mount({});
    act(() => {
      useAppStore.setState({ updaterStatus: 'available', updateVersion: '0.40.1' });
    });

    const foot = Array.from(rail().querySelectorAll('[data-shell-rail-item]'), (item) =>
      item.getAttribute('data-shell-rail-item'),
    ).slice(-3);
    expect(foot).toEqual(['settings', 'update', 'help']);
    expect(wordsOf().slice(-3)).toEqual(['Settings', 'Update', 'Help']);
  });

  it('takes the update mark away once the update is gone and leaves Help', () => {
    mount({});
    act(() => {
      useAppStore.setState({ updaterStatus: 'available', updateVersion: '0.40.1' });
    });
    act(() => {
      useAppStore.setState({ updaterStatus: 'uptodate', updateVersion: null });
    });

    expect(rail().querySelector('[data-shell-rail-item="update"]')).toBeNull();
    expect(rail().querySelector('[data-shell-rail-item="help"]')).not.toBeNull();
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

    expect(wordsOf()).toEqual(['Settings', 'Help']);
  });
});

describe('the marks the places rail carries', () => {
  const writeDraft = () =>
    act(() => {
      useAppStore.setState({
        sessionDrafts: {
          [harborline.id]: { ...EMPTY_SESSION_DRAFT, workflowGoal: 'Add rate limits' },
        },
      });
    });

  it('dots New and names the draft while one waits on another page', () => {
    mount({});
    within(rail()).getByRole('button', { name: 'New session' });

    writeDraft();

    within(rail()).getByRole('button', { name: 'New session, draft in progress' });
  });

  it('drops the draft dot while the draft itself is open', () => {
    mount({ placeOverride: 'new' });

    writeDraft();

    within(rail()).getByRole('button', { name: 'New session' });
    expect(current()).toEqual(['new']);
  });

  it('dots Tasks with the arrivals of the workspace and names how many', () => {
    useAppStore.setState({
      taskNewKeys: { [harborline.id]: ['linear:issue:412', 'github:pr:57'] },
    });
    mount({});

    within(rail()).getByRole('button', { name: 'Tasks, 2 new' });
  });

  it('lights no place while Help is open, the signature included', () => {
    mount({ placeOverride: 'help' });

    expect(rail().querySelectorAll('[aria-current]')).toHaveLength(0);
  });
});
