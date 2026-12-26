import { expect, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import type { ChatId } from '@goodboy/types';
import { brandedId } from '../../../features/history/testing/brandedId';
import { applyDocumentMaterial, getAppliedMaterial } from '../../../shared/lib/material';
import { useThemeStore, type ThemePreference } from '../../../shared/lib/theme';
import { pressShortcut } from '../../helpers/pressKey';
import {
  type Row,
  WAIT,
  studio,
  both,
  click,
  clickButton,
  heading,
  openPalette,
  settle,
  useAppStore,
  visible,
  workspaceTab,
  terminalDocked,
  workspacePage,
  archiveSession,
} from './harness';

let clipboardWrites: Array<string> = [];

const WORKSPACE_DOORS: ReadonlyArray<string> = ['home', 'impact'];

const workspaceDoorIn = (id: string): HTMLElement => {
  const existing = screen.queryByTestId(`workspace-door-${id}`);
  if (existing !== null) {
    return existing;
  }
  const head = document.querySelector<HTMLElement>(
    '[data-shell-rail] [data-shell-rail-item="workspace"]',
  );
  if (head === null) {
    throw new Error('The sidebar has no workspace head');
  }
  fireEvent.click(head);
  return screen.getByTestId(`workspace-door-${id}`);
};

const doorIn = (name: string): HTMLElement => {
  if (WORKSPACE_DOORS.includes(name)) {
    return workspaceDoorIn(name);
  }
  const door = document.querySelector<HTMLElement>(
    `[data-shell-rail] [data-shell-rail-item="${name}"]`,
  );
  expect(door).not.toBeNull();
  return door as HTMLElement;
};

const openHelpPanel = async (): Promise<void> => {
  await click(doorIn('board'));
  await clickButton(/^Help/);
};

const DOOR_ORDER: ReadonlyArray<string> = [
  'board',
  'inbox',
  'chat',
  'workspacePage',
  'connections',
];

const railTool = (name: 'terminal' | 'browser' | 'monitoring'): HTMLElement => {
  return screen.getByTestId(`pane-toggle-${name}`);
};

const doorIdsInColumn = (): ReadonlyArray<string> =>
  Array.from(
    document.querySelectorAll<HTMLElement>('[data-shell-rail] [data-shell-rail-item]'),
  ).map((door) => door.getAttribute('data-shell-rail-item') ?? '');

const glassRow: Row = {
  name: 'palette: Turn on glass shows the desktop through the frame',
  covers: ['palette:Turn on glass'],
  open: async () => {
    await clickButton(/^Search or run \(/);
    const input = await screen.findByRole('combobox', { name: /search/i });
    fireEvent.change(input, { target: { value: 'glass' } });
    await settle();
    fireEvent.mouseDown(await screen.findByRole('option', { name: /^Turn on glass/ }));
    await settle();
  },
  lands: async () => {
    await waitFor(() => expect(getAppliedMaterial()).toBe('glass'), WAIT);
    applyDocumentMaterial({ material: 'solid' });
  },
};

const themeRow = ({ choice }: { readonly choice: ThemePreference }): Row => ({
  name: `palette: Theme, ${choice} sets the theme`,
  covers: ['palette:Theme'],
  open: async () => {
    await clickButton(/^Search or run \(/);
    const input = await screen.findByRole('combobox', { name: /search/i });
    fireEvent.change(input, { target: { value: 'theme' } });
    await settle();
    const rows = await screen.findAllByRole('option', { name: /^Theme/ });
    const row = rows.find(
      (candidate) =>
        candidate.getAttribute('aria-description')?.includes('Look and alerts') !== true,
    );
    if (row === undefined) {
      throw new Error('the palette draws no Theme row');
    }
    fireEvent.mouseDown(row);
    await settle();
    const option = await screen.findByRole('option', { name: new RegExp(`^${choice}`, 'i') });
    fireEvent.mouseDown(option);
    await settle();
  },
  lands: async () => {
    await waitFor(() => expect(useThemeStore.getState().preference).toBe(choice), WAIT);
  },
});

export const COLUMN_DOOR_ROWS: ReadonlyArray<Row> = [
  glassRow,
  ...(['dark', 'light', 'system'] as const).map((choice) => themeRow({ choice })),
  {
    name: 'rail: the places stand in the ranked order',
    covers: [],
    open: async () => undefined,
    lands: async () => {
      expect(doorIdsInColumn().filter((id) => DOOR_ORDER.includes(id))).toEqual(DOOR_ORDER);
      expect(doorIn('board').getAttribute('aria-label')).toMatch(/^Board/);
      expect(doorIn('inbox').getAttribute('aria-label')).toMatch(/^Tasks/);
    },
  },
  {
    name: 'palette verb: Copy worktree path',
    covers: ['palette:Copy worktree path'],
    open: async () => {
      clipboardWrites = [];
      vi.spyOn(navigator.clipboard, 'writeText').mockImplementation(async (text: string) => {
        clipboardWrites.push(text);
      });
      await openPalette(/^Copy worktree path$/, 'copy worktree path');
      const all = screen.queryByRole('option', { name: 'Copy all paths' });
      if (all !== null) {
        fireEvent.mouseDown(all);
        await settle();
      }
    },
    lands: async () => {
      await waitFor(() => expect(clipboardWrites).toHaveLength(1), WAIT);
      expect(clipboardWrites[0]?.trim()).not.toBe('');
    },
  },
  ...(['Copy branch name', 'Copy pull request link'] as const).map((label): Row => ({
    name: `palette verb: ${label}`,
    covers: [`palette:${label}`],
    open: async () => {
      clipboardWrites = [];
      vi.spyOn(navigator.clipboard, 'writeText').mockImplementation(async (text: string) => {
        clipboardWrites.push(text);
      });
      await openPalette(new RegExp(`^${label}$`), label);
      fireEvent.mouseDown((await screen.findAllByRole('option', { name: / · / }))[0]!);
      await settle();
    },
    lands: async () => {
      await waitFor(() => expect(clipboardWrites).toHaveLength(1), WAIT);
      expect(clipboardWrites[0]?.trim()).not.toBe('');
    },
  })),
  {
    name: 'palette verb: Archive archives an idle session at once',
    covers: ['palette:Archive'],
    open: async () => {
      useAppStore.setState({ archiveTask: async () => undefined } as never);
      await openPalette(/^Archive$/, 'archive');
    },
    lands: async () => {
      expect(await screen.findByText('Session archived', {}, WAIT)).toBeDefined();
      expect(screen.queryByText('Archive session?')).toBeNull();
    },
  },
  {
    name: 'palette verb: Delete asks first',
    covers: ['palette:Delete…'],
    open: async (ctx) => {
      archiveSession({ sessionId: ctx.sessionId });
      await openPalette(/^Delete…/, 'delete');
    },
    lands: async () => expect(await screen.findByText('Delete session?', {}, WAIT)).toBeDefined(),
  },
  {
    name: 'palette: New workspace',
    covers: ['navigate', 'studio:addWorkspace', 'openAddWorkspace', 'palette:New workspace'],
    door: 'palette',
    open: () => openPalette(/^New workspace/, 'New workspace'),
    lands: () => studio('New workspace'),
  },
  {
    name: 'palette: Resume setup opens the setup where it paused',
    covers: ['palette:Resume setup'],
    open: () => openPalette(/^Resume setup/, 'Resume setup'),
    lands: () => visible('dialog', 'Goodboy setup'),
  },
  {
    name: 'palette: searching Open a folder finds New workspace',
    covers: ['palette:New workspace'],
    open: () => openPalette(/^New workspace/, 'Open a folder'),
    lands: () => studio('New workspace'),
  },
  {
    name: 'palette: searching Start a new project finds New workspace',
    covers: ['palette:New workspace'],
    open: () => openPalette(/^New workspace/, 'Start a new project'),
    lands: () => studio('New workspace'),
  },
  {
    name: 'column: inbox',
    covers: ['openInbox', 'studio:inbox'],
    door: 'visible',
    open: () => click(doorIn('inbox')),
    lands: both(
      () => studio('Tasks'),
      () => heading(/^Tasks$/),
      async () => expect(doorIn('inbox').getAttribute('aria-current')).toBe('page'),
    ),
  },
  {
    name: 'right rail: Terminal docks beside the place and its button is pressed',
    covers: ['rail:terminal'],
    door: 'visible',
    open: () => click(railTool('terminal')),
    lands: both(
      async () => {
        await terminalDocked();
      },
      async () => expect(railTool('terminal').getAttribute('aria-pressed')).toBe('true'),
      async () => expect(useAppStore.getState().appStudio).toBeNull(),
    ),
  },
  {
    name: 'right rail: Browser docks beside the place',
    covers: ['rail:browser'],
    door: 'visible',
    open: () => click(railTool('browser')),
    lands: both(
      async () => expect(useAppStore.getState().drawer?.kind).toBe('browser'),
      async () => expect(railTool('browser').getAttribute('aria-pressed')).toBe('true'),
      async () => expect(useAppStore.getState().appStudio).toBeNull(),
    ),
  },
  {
    name: 'column: impact',
    covers: ['openImpact', 'studio:impact'],
    door: 'visible',
    open: () => click(doorIn('impact')),
    lands: both(
      () => studio('Impact'),
      () => heading('Impact'),
    ),
  },
  {
    name: 'column: connections',
    covers: ['openConnections', 'studio:connections'],
    door: 'visible',
    open: () => click(doorIn('connections')),
    lands: both(
      () => studio('Accounts'),
      () => heading('Accounts'),
      async () => expect(doorIn('connections').getAttribute('aria-current')).toBe('page'),
    ),
  },
  {
    name: 'column: calendar',
    covers: ['openCalendar', 'studio:calendar'],
    door: 'visible',
    open: () => click(doorIn('calendar')),
    lands: both(
      () => studio('Calendar'),
      () => heading('Calendar'),
      async () => expect(doorIn('calendar').getAttribute('aria-current')).toBe('page'),
    ),
  },
  {
    name: 'column: workspace',
    covers: ['openWorkspacePage', 'studio:workspace'],
    door: 'visible',
    open: () => click(doorIn('workspacePage')),
    lands: both(
      () => studio('Workspace'),
      () => visible('tab', 'Projects'),
      () => visible('tab', 'Models'),
      async () => expect(doorIn('workspacePage').getAttribute('aria-current')).toBe('page'),
    ),
  },
  {
    name: 'palette: Go to Mail opens the Mail page',
    covers: ['studio:mail', 'palette:Mail'],
    door: 'palette',
    open: () => openPalette(/^Mail$/, 'mail'),
    lands: both(
      () => studio('Mail'),
      () => heading('Mail'),
    ),
  },
  {
    name: 'palette: Go to Voice opens the Goodboy chat, wide',
    covers: ['palette:Voice'],
    open: () => openPalette(/^Voice$/, 'voice'),
    lands: async () => {
      await screen.findByRole('heading', { name: 'Goodboy' }, WAIT);
      expect(useAppStore.getState().maximizedDock).toBe('assistant');
      expect(useAppStore.getState().appStudio).toBeNull();
    },
  },
  {
    name: 'calendar head: Your list then Meetings opens the Meetings page',
    covers: ['studio:calendarMeeting'],
    door: 'visible',
    open: async () => {
      await click(doorIn('calendar'));
      await clickButton(/^Your list/);
      await click(await screen.findByRole('tab', { name: 'Meetings' }));
      await clickButton('Open Meetings');
    },
    lands: both(
      () => studio('Meetings'),
      () => heading('Meetings'),
      async () => expect(doorIn('calendar').getAttribute('aria-current')).toBe('page'),
    ),
  },
  {
    name: 'top bar: the pen opens Your list',
    covers: ['openYourList', 'studio:yourList'],
    door: 'visible',
    open: async () => {
      await clickButton(/^Jot a todo, note or reminder/);
      await clickButton('Open your list');
    },
    lands: both(
      () => studio('Your list'),
      () => heading('Your list'),
    ),
  },
  {
    name: 'palette: Go to Workspace',
    covers: ['palette:Workspace'],
    open: () => openPalette(/^Workspace$/, 'Workspace'),
    lands: () => studio('Workspace'),
  },
  {
    name: 'palette: Go to Your list',
    covers: ['palette:Your list'],
    open: () => openPalette(/^Your list/, 'Your list'),
    lands: () => studio('Your list'),
  },
  {
    name: 'palette: Go to Calendar',
    covers: ['palette:Calendar'],
    open: () => openPalette(/^Calendar/, 'Calendar'),
    lands: () => studio('Calendar'),
  },
  {
    name: 'palette: Go to Accounts answers to Providers',
    covers: ['palette:Accounts'],
    open: () => openPalette(/^Accounts/, 'Providers'),
    lands: () => studio('Accounts'),
  },
  {
    name: 'palette: Go to Accounts answers to Integrations',
    covers: [],
    open: () => openPalette(/^Accounts/, 'Integrations'),
    lands: () => studio('Accounts'),
  },
  {
    name: 'palette: Go to Monitoring opens the Monitoring panel',
    covers: ['palette:Monitoring'],
    open: () => openPalette(/^Monitoring/, 'Monitoring'),
    lands: both(
      async () => {
        await screen.findByRole('region', { name: 'Monitoring' });
      },
      async () => expect(useAppStore.getState().drawer?.kind).toBe('monitoring'),
      async () => expect(useAppStore.getState().appStudio).toBeNull(),
    ),
  },
  {
    name: 'column: chat',
    covers: ['openChat', 'studio:chat'],
    door: 'visible',
    open: () => click(doorIn('chat')),
    lands: both(
      () => studio('Chat'),
      async () => {
        await screen.findByPlaceholderText(/^Ask about /);
      },
      () => visible('complementary', 'Chat list'),
    ),
  },
  {
    name: 'rail: settings opens a page and leaves the rail live',
    covers: ['openSettings', 'studio:settings', 'scope:home'],
    door: 'visible',
    open: () => click(doorIn('settings')),
    lands: both(
      () => visible('complementary', 'Settings scopes'),
      () => visible('button', /^Back to app/),
      async () => {
        expect(document.querySelector('[data-shell-rail]')?.closest('[inert]')).toBe(null);
        expect(doorIn('settings').getAttribute('aria-current')).toBe('page');
      },
    ),
  },
  {
    name: 'key: board from a session, whose own row was the lit one',
    covers: ['navigate'],
    open: async () => {
      expect(doorIn('board').getAttribute('aria-current')).toBeNull();
      expect(
        doorIn(`session-${useAppStore.getState().currentSessionId ?? ''}`).getAttribute(
          'aria-current',
        ),
      ).toBe('page');
      pressShortcut({ id: 'place.2' });
      await settle();
    },
    lands: both(
      () => heading('Board'),
      async () => expect(useAppStore.getState().currentSessionId).toBeNull(),
    ),
  },
  {
    name: 'top bar: New session opens the draft',
    covers: ['column:new'],
    open: () => clickButton(/^New session/),
    lands: () => heading('New session'),
  },
  {
    name: 'key: New chat opens an empty chat even with a last chat',
    covers: ['openNewChat'],
    open: async () => {
      const state = useAppStore.getState();
      const workspaceId = state.currentWorkspaceId;
      if (workspaceId === null) {
        throw new Error('The journey needs its workspace');
      }
      useAppStore.setState({
        lastChatByWorkspace: {
          ...state.lastChatByWorkspace,
          [workspaceId]: brandedId<ChatId>({ value: 'doors-last-chat' }),
        },
      });
      pressShortcut({ id: 'chat.new' });
      await settle();
    },
    lands: both(
      () => studio('Chat'),
      async () => {
        await screen.findByPlaceholderText(/^Ask about /);
      },
      async () => expect(useAppStore.getState().appStudio).toEqual({ kind: 'chat', chatId: null }),
    ),
  },
  {
    name: 'right rail: the Terminal button docks a terminal and counts it in its label',
    covers: ['toggleTerminalDock'],
    open: () => click(railTool('terminal')),
    lands: both(
      async () =>
        waitFor(
          () =>
            expect(
              Object.values(useAppStore.getState().terminalTabs).flat().length,
            ).toBeGreaterThan(0),
          WAIT,
        ),
      async () =>
        waitFor(
          () =>
            expect(railTool('terminal').getAttribute('aria-label')).toMatch(
              /^Terminal, \d+ running/,
            ),
          WAIT,
        ),
    ),
  },
  {
    name: "help: the Help panel opens What's new",
    covers: ['openChangelog', 'studio:changelog'],
    door: 'visible',
    open: async () => {
      await openHelpPanel();
      await clickButton(/^What's new/);
    },
    lands: both(
      () => studio('Help'),
      () => heading(/^Goodboy \d/),
    ),
  },
  {
    name: "palette: Guide, then the What's new tab",
    covers: ['openChangelog', 'studio:changelog'],
    door: 'palette',
    open: async () => {
      await openPalette(/^Guide/);
      await click(await screen.findByRole('tab', { name: "What's new" }));
    },
    lands: both(
      () => studio('Help'),
      () => heading(/^Goodboy \d/),
    ),
  },
  {
    name: 'palette: the Guide opens from the palette',
    covers: ['studio:guide'],
    door: 'palette',
    open: () => openPalette(/^Guide/),
    lands: () => studio('Help'),
  },
  {
    name: 'help: the Help panel opens the full Guide',
    covers: ['studio:guide'],
    door: 'visible',
    open: async () => {
      await openHelpPanel();
      await clickButton(/^Open the full guide/);
    },
    lands: () => studio('Help'),
  },
  {
    name: 'column: Report a bug in the Help panel opens the sheet',
    covers: ['column:report'],
    open: async () => {
      await openHelpPanel();
      await clickButton(/^Report a bug/);
    },
    lands: () => visible('dialog', 'Report a bug'),
  },
  {
    name: 'top bar: all notifications',
    covers: ['studio:notifications'],
    door: 'visible',
    open: async () => {
      await clickButton(/^Notifications$/);
      await clickButton(/^Open all notifications/);
    },
    lands: () => heading('Notifications'),
  },
  {
    name: 'workspace switcher: Open Workspace',
    covers: ['studio:workspace'],
    door: 'visible',
    open: async () => {
      await clickButton(/^Switch workspace/);
      await clickButton(/^Open Workspace/);
    },
    lands: both(
      () => studio('Workspace'),
      async () =>
        waitFor(
          () =>
            expect(
              screen
                .getAllByRole('tab', { name: /^Overview/ })
                .some((tab) => tab.getAttribute('aria-selected') === 'true'),
            ).toBe(true),
          WAIT,
        ),
    ),
  },
  {
    name: 'workspace switcher: Manage folders',
    covers: ['studio:workspace'],
    door: 'visible',
    open: async () => {
      await clickButton(/^Switch workspace/);
      await clickButton(/^Manage folders/);
    },
    lands: workspaceTab('Projects'),
  },
  {
    name: 'workspace switcher: New workspace',
    covers: ['studio:addWorkspace'],
    door: 'visible',
    open: async () => {
      await clickButton(/^Switch workspace/);
      await clickButton(/^New workspace/);
    },
    lands: () => studio('New workspace'),
  },
];
