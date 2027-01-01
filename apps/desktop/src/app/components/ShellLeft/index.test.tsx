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
import { brandId, type Session, type SessionId } from '@goodboy/types';
import { aProject } from '@goodboy/types/testing';
import { SETTING_PROFILE_NAME } from '../../../features/settings/settings';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import {
  harborline,
  mergedGithub,
  seedColumn,
  sessionOf,
} from '../../../features/workspace/testing/sessionColumn';
import { shortcutGlyphs } from '../../../shared/keyboard/registry';
import { tooltipTextOf } from '../../../__tests__/helpers/tooltip';
import { giveSidebarHeight } from '../../../test/giveSidebarHeight';
import { shellArrangement } from '../../shellArrangement';
import type { ColumnPlace } from '../../../shared/navigation/columnPlace';
import type { ColumnActions } from './columnDoors';
import { ShellLeft } from '.';

let useAppStore: StoryStore;

const SIDEBAR_HEIGHT_PX = 680;

const ARRANGEMENT = shellArrangement({ hasWorkspace: true });

const open = sessionOf({ goal: 'Fix webhook retries', lastOpenedAt: '2026-10-06T09:00:00.000Z' });

const OPEN_ID = brandId<SessionId>({ value: open.id });

const pinned = sessionOf({
  goal: 'Stop retried webhooks posting twice',
  updatedAt: '2026-10-05T09:00:00.000Z',
});

const newer = sessionOf({
  goal: 'Rotate the processor signing secret',
  updatedAt: '2026-10-07T09:00:00.000Z',
});

const PINNED_ID = brandId<SessionId>({ value: pinned.id });

const actionsOf = (): ColumnActions => ({
  openHome: vi.fn(),
  openBoard: vi.fn(),
  openInbox: vi.fn(),
  openChat: vi.fn(),
  openNewChat: vi.fn(),
  openConnections: vi.fn(),
  openMail: vi.fn(),
  openTeam: vi.fn(),
  openCalendar: vi.fn(),
  openWorkspacePage: vi.fn(),
  openSettings: vi.fn(),
  openChangelog: vi.fn(),
});

type MountParams = {
  readonly actions?: ColumnActions;
  readonly currentSessionId?: SessionId | null;
  readonly placeOverride?: ColumnPlace;
  readonly isBoardOpen?: boolean;
  readonly sessions?: ReadonlyArray<Session>;
};

const mount = ({
  actions = actionsOf(),
  currentSessionId = null,
  placeOverride,
  isBoardOpen = false,
  sessions = [open],
}: MountParams) => {
  seedColumn({ store: useAppStore, sessions, currentSessionId });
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
  Array.from(
    rail().querySelectorAll('button:not([data-session-row])'),
    (item) => item.getAttribute('aria-label') ?? '',
  );

const sectionOf = (name: string): HTMLElement => within(rail()).getByRole('group', { name });

const titlesIn = (section: HTMLElement): ReadonlyArray<string> =>
  Array.from(section.querySelectorAll('[data-session-row]'), (row) => row.textContent ?? '');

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
  giveSidebarHeight({ heightPx: SIDEBAR_HEIGHT_PX });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('the sidebar', () => {
  it('draws the workspace head, New session, the places, the sessions, then Accounts, Settings and the profile', () => {
    mount({});

    expect(rail().getAttribute('data-shell-rail')).toBe('sidebar');
    expect(rail().style.width).toBe('var(--goodboy-sidebar-width, 232px)');
    expect(wordsOf()).toEqual([
      'Switch workspace: Harborline',
      'New session',
      'Home',
      'Board',
      'Tasks',
      'Chat',
      'Mail',
      'Team',
      'Calendar',
      'Workspace',
      'Accounts',
      'Settings',
      'About you',
    ]);
    expect(within(rail()).queryByRole('button', { name: /Monitoring/ })).toBeNull();
  });

  it('names the sections of the sidebar', () => {
    mount({});

    within(rail()).getByRole('group', { name: 'Work' });
    within(rail()).getByRole('group', { name: 'People' });
    within(rail()).getByRole('group', { name: 'This workspace' });
    within(rail()).getByRole('group', { name: 'Sessions' });
  });

  it('has no All sessions row and no Sessions popover trigger', () => {
    mount({});

    expect(within(rail()).queryByText('All sessions')).toBeNull();
    expect(within(rail()).queryByRole('button', { name: 'Sessions' })).toBeNull();
    expect(
      rail().querySelector('[aria-haspopup="dialog"][data-shell-rail-item="sessions"]'),
    ).toBeNull();
  });

  it('opens every place through its own action, once', () => {
    const actions = mount({ placeOverride: 'settings' });
    const routes: ReadonlyArray<readonly [string, keyof ColumnActions]> = [
      ['Home', 'openHome'],
      ['Board', 'openBoard'],
      ['Tasks', 'openInbox'],
      ['Chat', 'openChat'],
      ['Mail', 'openMail'],
      ['Team', 'openTeam'],
      ['Calendar', 'openCalendar'],
      ['Workspace', 'openWorkspacePage'],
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

  it('lights the session alone while it is open, and a click on the Board goes there', () => {
    const actions = mount({ currentSessionId: OPEN_ID });

    expect(current()).toEqual([`session-${OPEN_ID}`]);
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

  it.each<readonly [ColumnPlace, string]>([
    ['home', 'home'],
    ['impact', 'workspace'],
    ['help', 'workspace'],
    ['notifications', 'workspace'],
    ['addWorkspace', 'workspace'],
    ['board', 'board'],
    ['inbox', 'inbox'],
    ['chat', 'chat'],
    ['mail', 'mail'],
    ['team', 'team'],
    ['calendar', 'calendar'],
    ['calendarMeeting', 'calendar'],
    ['workspacePage', 'workspacePage'],
    ['connections', 'connections'],
    ['settings', 'settings'],
    [null, `session-${OPEN_ID}`],
  ])('lights exactly one row on %s: %s', (placeOverride, row) => {
    mount({ currentSessionId: OPEN_ID, placeOverride });

    const lit = Array.from(rail().querySelectorAll('[data-selected="true"]'));
    expect(lit.map((item) => item.getAttribute('data-shell-rail-item'))).toEqual([row]);
    expect(lit[0]?.getAttribute('aria-current')).toBe(row === 'workspace' ? 'true' : 'page');
  });

  it('lights New session while the draft is open, and nothing else', () => {
    mount({ placeOverride: 'new' });

    const lit = Array.from(rail().querySelectorAll('[aria-current="page"]'));
    expect(lit).toHaveLength(1);
    expect(lit[0]?.hasAttribute('data-new-session')).toBe(true);
  });

  it('follows the session out: closing it leaves Home, and Home is lit', () => {
    mount({ currentSessionId: OPEN_ID });

    act(() => {
      useAppStore.setState({ currentSessionId: null });
    });

    expect(current()).toEqual(['home']);
  });

  it('puts Home first of the places, with its key and no number', () => {
    mount({ sessions: [open, pinned] });

    const places = within(sectionOf('Work')).getAllByRole('button');
    expect(places.slice(0, 2).map((place) => place.getAttribute('data-shell-rail-item'))).toEqual([
      'home',
      'board',
    ]);
    const home = within(rail()).getByRole('button', { name: 'Home' });
    expect(home.querySelector('svg')).not.toBeNull();
    expect(home.querySelector('[data-count-badge]')).toBeNull();
    expect(tooltipTextOf({ element: home })).toContain(shortcutGlyphs('place.1'));
  });

  it('does one thing on a press of the workspace name: it opens the popover', () => {
    const actions = mount({ placeOverride: 'board' });

    fireEvent.click(within(rail()).getByRole('button', { name: /Switch workspace/ }));

    const dialog = screen.getByRole('dialog', { name: 'Switch or open a workspace' });
    expect(within(dialog).queryByRole('button', { name: 'Home' })).toBeNull();
    expect(actions.openHome).not.toHaveBeenCalled();
  });

  it('keeps the count of projects to pull on a button of its own beside the Workspace row', () => {
    const actions = mount({});
    const project = aProject({ workspaceId: harborline.id, name: 'payments-api', kind: 'repo' });
    act(() => {
      useAppStore.setState({
        projects: [project],
        repoDivergence: {
          [project.id]: {
            state: 'behind',
            base: 'main',
            upstream: 'origin/main',
            ahead: 0,
            behind: 3,
            checkoutBranch: 'main',
            uncommitted: 0,
            message: null,
          },
        },
      });
    });

    const row = within(rail()).getByRole('button', { name: 'Workspace' });
    const badge = within(rail()).getByRole('button', { name: '1 repository behind' });
    expect(row.contains(badge)).toBe(false);
    expect(tooltipTextOf({ element: badge })).toBe(`1 repository behind: ${project.name}`);
    expect(itemIds().indexOf('repo-pull')).toBe(itemIds().indexOf('workspacePage') + 1);
    fireEvent.click(row);
    expect(actions.openWorkspacePage).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog', { name: 'Projects to pull' })).toBeNull();
    fireEvent.click(badge);
    expect(actions.openWorkspacePage).toHaveBeenCalledOnce();
    screen.getByRole('dialog', { name: 'Projects to pull' });
    within(rail()).getByRole('button', { name: 'Switch workspace: Harborline' });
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

    expect(itemIds()).toEqual(['settings']);
  });
});

describe('the pinned and the open sessions', () => {
  it('lists the open sessions of the workspace under Sessions, newest activity first', () => {
    mount({ sessions: [open, pinned, newer] });

    expect(titlesIn(sectionOf('Sessions'))).toEqual([
      'Rotate the processor signing secret',
      'Stop retried webhooks posting twice',
      'Fix webhook retries',
    ]);
    expect(sectionOf('Sessions').querySelectorAll('[data-session-row="open"]')).toHaveLength(3);
  });

  it('splits the pinned sessions from the open ones and never repeats a pinned one', () => {
    useAppStore.setState({ sessionPins: { [harborline.id]: [{ id: PINNED_ID, at: 1 }] } });
    mount({ sessions: [open, pinned, newer] });

    expect(titlesIn(sectionOf('Pinned'))).toEqual(['Stop retried webhooks posting twice']);
    expect(sectionOf('Pinned').querySelector('[data-session-row="pinned"]')).not.toBeNull();
    expect(titlesIn(sectionOf('Sessions'))).toEqual([
      'Rotate the processor signing secret',
      'Fix webhook retries',
    ]);
  });

  it('draws no Pinned section while nothing is pinned', () => {
    mount({ sessions: [open] });

    expect(within(rail()).queryByRole('group', { name: 'Pinned' })).toBeNull();
  });

  it('lists the open session once, lit, in the Sessions section and never as a second guest row', () => {
    mount({ currentSessionId: OPEN_ID });

    const rows = rail().querySelectorAll('[data-session-row]');
    expect(rows).toHaveLength(1);
    expect(rows[0]?.getAttribute('data-selected')).toBe('true');
    expect(rows[0]?.textContent).toContain('Fix webhook retries');
  });

  it('lists a pinned session with its readable title', () => {
    useAppStore.setState({ sessionPins: { [harborline.id]: [{ id: OPEN_ID, at: 1 }] } });
    mount({});

    const row = sectionOf('Pinned').querySelector('[data-session-row="pinned"]');
    expect(row?.textContent).toContain('Fix webhook retries');
  });

  it('keeps the open list in its own scroll region, with the foot outside of it', () => {
    const many = Array.from({ length: 200 }, (_, index) =>
      sessionOf({
        goal: `Harborline task ${index}`,
        updatedAt: `2026-09-${String((index % 28) + 1).padStart(2, '0')}T09:00:00.000Z`,
      }),
    );
    mount({ sessions: many });

    const scroller = sectionOf('Sessions').querySelector('.mask-fade-y');
    const drawn = scroller?.querySelectorAll('[data-session-row="open"]').length ?? 0;
    expect(drawn).toBeGreaterThan(10);
    expect(drawn).toBeLessThan(60);
    for (const id of ['connections', 'settings', 'profile']) {
      const foot = rail().querySelector(`[data-shell-rail-item="${id}"]`);
      expect(foot).not.toBeNull();
      expect(scroller?.contains(foot)).toBe(false);
    }
    expect(sectionOf('Sessions').getAttribute('data-sidebar-scroll')).toBe('fill');
  });

  it('draws only the rows in view and brings the others in as the list scrolls', () => {
    const many = Array.from({ length: 200 }, (_, index) =>
      sessionOf({
        goal: `Harborline task ${index}`,
        updatedAt: new Date(Date.UTC(2026, 0, 1) + index * 60_000).toISOString(),
      }),
    );
    mount({ sessions: many });

    const scroller = sectionOf('Sessions').querySelector<HTMLElement>('.mask-fade-y');
    expect(scroller).not.toBeNull();
    if (scroller === null) {
      return;
    }
    expect(titlesIn(scroller)[0]).toBe('Harborline task 199');
    expect(titlesIn(scroller)).not.toContain('Harborline task 99');

    scroller.scrollTop = 34 * 100;
    fireEvent.scroll(scroller);

    expect(titlesIn(scroller)).toContain('Harborline task 99');
    expect(titlesIn(scroller)).not.toContain('Harborline task 199');
  });

  it('draws no session row while the list has no height to show them in', () => {
    giveSidebarHeight({ heightPx: 0 });
    mount({ sessions: [open, pinned, newer] });

    expect(sectionOf('Sessions').querySelectorAll('[data-session-row]')).toHaveLength(0);
  });

  it('keeps the focused row and the next ones in the list while the arrow keys walk it', () => {
    const many = Array.from({ length: 80 }, (_, index) =>
      sessionOf({
        goal: `Harborline task ${index}`,
        updatedAt: new Date(Date.UTC(2026, 0, 1) + index * 60_000).toISOString(),
      }),
    );
    mount({ sessions: many });

    let row = sectionOf('Sessions').querySelector<HTMLElement>('[data-session-row]');
    for (let step = 0; step < 40; step += 1) {
      expect(row).not.toBeNull();
      if (row === null) {
        return;
      }
      row.focus();
      fireEvent.keyDown(row, { key: 'ArrowDown' });
      row = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }

    expect(row?.textContent).toBe('Harborline task 39');
  });

  it('brings a session opened from elsewhere into the list, and leaves it when you scroll away', () => {
    const many = Array.from({ length: 80 }, (_, index) =>
      sessionOf({
        goal: `Harborline task ${index}`,
        updatedAt: new Date(Date.UTC(2026, 0, 1) + index * 60_000).toISOString(),
      }),
    );
    const last = many[0];
    expect(last).toBeDefined();
    if (last === undefined) {
      return;
    }
    const scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView');
    mount({ sessions: many });
    const currentRow = () =>
      sectionOf('Sessions').querySelector<HTMLElement>('[data-session-row][aria-current="page"]');
    expect(titlesIn(sectionOf('Sessions'))).not.toContain('Harborline task 0');

    act(() => useAppStore.setState({ currentSessionId: brandId<SessionId>({ value: last.id }) }));

    expect(currentRow()?.textContent).toBe('Harborline task 0');
    const viewport = sectionOf('Sessions').querySelector<HTMLElement>('.mask-fade-y');
    expect(viewport).not.toBeNull();
    if (viewport === null) {
      return;
    }
    const shownAt = viewport.scrollTop;
    expect(shownAt).toBeGreaterThan(0);

    viewport.scrollTop = 0;
    fireEvent.scroll(viewport);
    expect(currentRow()).toBeNull();
    scrollIntoView.mockClear();
    viewport.scrollTop = shownAt - SIDEBAR_HEIGHT_PX;
    fireEvent.scroll(viewport);

    expect(viewport.scrollTop).toBe(shownAt - SIDEBAR_HEIGHT_PX);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('moves the arrow keys across the places, both sections and the foot', () => {
    useAppStore.setState({ sessionPins: { [harborline.id]: [{ id: PINNED_ID, at: 1 }] } });
    mount({ sessions: [open, pinned, newer] });

    const ids = Array.from(rail().querySelectorAll<HTMLElement>('[data-shell-rail-item]'));
    const pinnedRow = sectionOf('Pinned').querySelector<HTMLElement>('[data-session-row]');
    const first = sectionOf('Sessions').querySelector<HTMLElement>('[data-session-row]');
    expect(pinnedRow).not.toBeNull();
    expect(first).not.toBeNull();
    if (pinnedRow === null || first === null) {
      return;
    }
    pinnedRow.focus();
    fireEvent.keyDown(pinnedRow, { key: 'ArrowDown' });

    expect(document.activeElement).toBe(first);
    expect(ids.indexOf(first)).toBe(ids.indexOf(pinnedRow) + 1);
  });
});

describe('the finished sessions', () => {
  const merged = sessionOf({
    goal: 'Paginate the payments list',
    updatedAt: '2026-10-08T09:00:00.000Z',
  });

  const MERGED_ID = brandId<SessionId>({ value: merged.id });

  const settle = () =>
    act(() => {
      useAppStore.setState({ sessionGithub: { [MERGED_ID]: mergedGithub() } });
    });

  const fold = () => within(rail()).getByRole('button', { name: '1 finished' });

  it('fold into one row after the open ones, and open in place', () => {
    mount({ sessions: [open, merged, newer] });
    settle();

    expect(titlesIn(sectionOf('Sessions'))).toEqual([
      'Rotate the processor signing secret',
      'Fix webhook retries',
    ]);
    expect(fold().getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(fold());

    expect(fold().getAttribute('aria-expanded')).toBe('true');
    expect(titlesIn(sectionOf('Sessions')).at(-1)).toBe('Paginate the payments list');
  });

  it('never hide the session you have open: its row stays, lit, with no fold beside it', () => {
    mount({ sessions: [open, merged], currentSessionId: MERGED_ID });
    settle();

    expect(within(rail()).queryByRole('button', { name: /finished/ })).toBeNull();
    expect(current()).toEqual([`session-${MERGED_ID}`]);
  });

  it('take their place in the walk of the arrow keys', () => {
    mount({ sessions: [open, merged] });
    settle();
    const row = sectionOf('Sessions').querySelector<HTMLElement>('[data-session-row]');
    row?.focus();
    fireEvent.keyDown(row ?? document.body, { key: 'ArrowDown' });

    expect(document.activeElement).toBe(fold());
  });
});

describe('the profile row', () => {
  it('reads About you beside a neutral person glyph while there is no name anywhere', () => {
    mount({});

    const row = within(rail()).getByRole('button', { name: 'About you' });
    const avatar = row.querySelector('[data-avatar="tone"]');
    expect(avatar?.querySelector('svg')).not.toBeNull();
    expect(avatar?.textContent).toBe('');
    expect(row.textContent).toBe('About you');
  });

  it('shows the name git has, and never saves it', async () => {
    stubStoryInvoke({ folder_git_author_name: 'Sam Rivera' });
    mount({});
    act(() =>
      useAppStore.setState({
        currentWorkspaceId: harborline.id,
        projects: [aProject({ workspaceId: harborline.id, name: 'ledger-core', kind: 'repo' })],
      }),
    );

    await within(rail()).findByRole('button', { name: 'Sam Rivera' });
    expect(useAppStore.getState().settings[SETTING_PROFILE_NAME]).toBeUndefined();
  });

  it('shows the name the user saved with one initial for a one word name', () => {
    useAppStore.setState({ settings: { [SETTING_PROFILE_NAME]: 'Mara' } });
    mount({});

    const row = within(rail()).getByRole('button', { name: 'Mara' });
    expect(row.querySelector('[data-avatar="tone"]')?.textContent).toBe('M');
  });

  it('draws two uppercase initials for a two word name, in the same box as the sibling icons', () => {
    useAppStore.setState({ settings: { [SETTING_PROFILE_NAME]: 'mara chen' } });
    mount({});

    const row = within(rail()).getByRole('button', { name: 'mara chen' });
    const avatar = row.querySelector('[data-avatar="tone"]');
    expect(avatar?.textContent).toBe('MC');
    expect(avatar?.parentElement?.tagName).toBe(
      within(rail()).getByRole('button', { name: 'Settings' }).querySelector('svg')?.parentElement
        ?.tagName,
    );
  });

  it('opens About you', () => {
    const navigate = vi.fn();
    mount({});
    act(() => useAppStore.setState({ navigate }));

    fireEvent.click(within(rail()).getByRole('button', { name: 'About you' }));

    expect(navigate).toHaveBeenCalledWith({
      studio: expect.objectContaining({ kind: 'workspace', tab: 'rules', section: 'about-you' }),
    });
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
