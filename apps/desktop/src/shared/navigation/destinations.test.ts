// @vitest-environment node
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { CONCEPT_ICONS } from '../components/conceptIcons';
import { SHORTCUTS } from '../keyboard/registry';
import { NAMES } from '../utils/names';
import { COLUMN_DOORS } from '../../app/components/ShellLeft/columnDoors';
import { LENS_ICON } from '../../features/session/lens-labels';
import { shortcutRows } from '../../features/settings/components/SettingsStudio/shortcutRows';
import {
  CHORD_PLACE_ORDER,
  DESTINATIONS,
  HELP_PLACE,
  PLACE_ORDER,
  RAIL_ORDER,
} from './destinations';
import { destinationOf } from './destinationOf';
import { placeShortcutOf } from './placeShortcutOf';

const MENU_SOURCE = join(__dirname, '..', '..', '..', 'src-tauri', 'src', 'app_menu.rs');

describe('the destination list', () => {
  it('names every destination once, in the order every channel shows', () => {
    expect(DESTINATIONS.map((destination) => destination.label)).toEqual([
      'Home',
      'Board',
      'Tasks',
      'Chat',
      'Mail',
      'Team',
      'Calendar',
      'Workspace',
      'Fido',
      'Notes',
      'Accounts',
      'Workflows',
      'Impact',
      'Monitoring',
      'Notifications',
      'Terminal',
      'Browser',
      'Settings',
      'Guide',
      "What's new",
    ]);
  });

  it('gives each destination its own glyph from the concept registry', () => {
    const registry = new Set<unknown>(Object.values(CONCEPT_ICONS));
    const icons = DESTINATIONS.map((destination) => destination.icon);

    expect(icons.filter((icon) => !registry.has(icon))).toEqual([]);
    expect(new Set(icons).size).toBe(icons.length);
  });

  it('keeps the session pages Runs and Artifacts off the glyphs of other destinations', () => {
    const doorIcons = new Set<unknown>(DESTINATIONS.map((destination) => destination.icon));

    expect(LENS_ICON.workflows).toBe(CONCEPT_ICONS.runs);
    expect(LENS_ICON.plans).toBe(CONCEPT_ICONS.plans);
    expect(doorIcons.has(LENS_ICON.workflows)).toBe(false);
    expect(doorIcons.has(LENS_ICON.plans)).toBe(false);
    expect(LENS_ICON.workflows).not.toBe(destinationOf({ id: 'workflows' }).icon);
  });

  it('reads each name from the names table', () => {
    expect(destinationOf({ id: 'board' }).label).toBe(NAMES.board);
    expect(destinationOf({ id: 'inbox' }).label).toBe(NAMES.tasks);
    expect(destinationOf({ id: 'notifications' }).label).toBe(NAMES.notifications);
    expect(destinationOf({ id: 'settings' }).label).toBe(NAMES.settings);
    expect(destinationOf({ id: 'guide' }).label).toBe(NAMES.guide);
    expect(destinationOf({ id: 'whatsNew' }).label).toBe(NAMES.whatsNew);
  });

  it('keeps the former name Sessions searchable on Board', () => {
    expect(destinationOf({ id: 'board' }).aliases).toContain('Sessions');
  });

  it('finds Accounts by Providers, Integrations and its former names', () => {
    expect(destinationOf({ id: 'connections' }).label).toBe(NAMES.accounts);
    expect(destinationOf({ id: 'connections' }).aliases).toEqual(
      expect.arrayContaining(['Providers', 'Integrations', 'Connect', 'Connections', 'Sign in']),
    );
  });

  it('keeps the former name Changelog searchable on What is new', () => {
    expect(destinationOf({ id: 'whatsNew' }).aliases).toContain('Changelog');
  });

  it('puts Settings, Guide and What is new at the foot, in the app scope', () => {
    const foot = DESTINATIONS.filter((destination) => destination.home === 'foot');

    expect(foot.map((destination) => destination.id)).toEqual(['settings', 'guide', 'whatsNew']);
    expect(foot.map((destination) => destination.scope)).toEqual(['app', 'app', 'app']);
  });

  it('puts every workspace page in the workspace scope', () => {
    const app = DESTINATIONS.filter((destination) => destination.home !== 'foot');

    expect(app.map((destination) => destination.scope)).toEqual(app.map(() => 'workspace'));
  });

  it('names the destination in the shortcut sheet, and says Show or hide for a right rail tool', () => {
    const keyed = DESTINATIONS.filter((destination) => destination.shortcutId !== undefined);

    expect(keyed.map((destination) => destination.id)).toEqual(['notes', 'terminal', 'settings']);
    keyed.forEach((destination) => {
      const id = destination.shortcutId;
      const expected =
        destination.home === 'rail' ? `Show or hide ${destination.label}` : destination.label;
      expect(id === undefined ? null : SHORTCUTS[id].label).toBe(expected);
    });
  });

  it('keeps Terminal and Browser on the right rail and every page in the column, the top bar or the foot', () => {
    const rail = DESTINATIONS.filter((destination) => destination.home === 'rail');

    expect(rail.map((destination) => destination.id)).toEqual(['terminal', 'browser']);
  });

  it('finds Notes by Todos, Reminders and its former name, and Calendar by Meetings only', () => {
    const notes = destinationOf({ id: 'notes' });
    const calendar = destinationOf({ id: 'calendar' });

    expect(notes.label).toBe('Notes');
    expect(notes.aliases).toEqual([
      'Todos',
      'Reminders',
      'Your list',
      'Promemoria',
      'Note',
      'Appunti',
    ]);
    expect(calendar.aliases).not.toContain('Reminders');
    expect(notes.home).toBe('topBar');
  });

  it('takes Voice and Monitoring off the places rail and the Go menu and keeps them in the palette', () => {
    const palette = DESTINATIONS.filter((destination) => destination.home === 'palette');

    expect(palette.map((destination) => destination.id)).toEqual(['voice', 'monitoring']);
    expect(palette.map((destination) => destination.menuId)).toEqual([undefined, undefined]);
  });

  it('gives every place but Voice a door and a menu bar entry, and the column a shortcut', () => {
    const menuIds = new Set(
      [...readFileSync(MENU_SOURCE, 'utf8').matchAll(/\bcommand\(\s*"([^"]+)"/g)].map(
        ([, id = '']) => id,
      ),
    );
    const places = PLACE_ORDER.flatMap((id) =>
      id === 'help' || id === 'voice' ? [] : [destinationOf({ id })],
    );

    expect(places).toHaveLength(12);
    places.forEach((destination) => {
      const hasDoor =
        COLUMN_DOORS.some((door) => door.id === destination.id) ||
        (destination.home === 'foot' && destination.id === 'settings') ||
        destination.home === 'workspace';
      expect(hasDoor, `${destination.id} has no door`).toBe(true);
      expect(menuIds.has(destination.menuId ?? ''), `${destination.id} has no menu entry`).toBe(
        true,
      );
      expect(
        destination.group === 'reference' ||
          destination.shortcutId !== undefined ||
          placeShortcutOf({ id: destination.id }) !== undefined,
        `${destination.id} has no shortcut`,
      ).toBe(true);
    });
  });

  it('keeps the number each place had, then gives Mail nine and Team zero', () => {
    expect(CHORD_PLACE_ORDER).toEqual([
      'home',
      'board',
      'inbox',
      'chat',
      'calendar',
      'workspacePage',
      'connections',
      'settings',
      'mail',
      'team',
    ]);
    expect(CHORD_PLACE_ORDER.map((id) => placeShortcutOf({ id }))).toEqual([
      'place.1',
      'place.2',
      'place.3',
      'place.4',
      'place.5',
      'place.6',
      'place.7',
      'place.8',
      'place.9',
      'place.10',
    ]);
    expect(placeShortcutOf({ id: 'workflows' })).toBeUndefined();
    expect(placeShortcutOf({ id: 'impact' })).toBeUndefined();
  });

  it('opens Home first in the Go menu', () => {
    expect(destinationOf({ id: 'home' }).menuId).toBe('menu.home');
    expect(
      DESTINATIONS.filter(({ home, menuId }) => home !== 'foot' && menuId !== undefined)[0]?.id,
    ).toBe('home');
  });

  it('lists the keyed destinations of the Navigate group in the order of the list', () => {
    const keyed = DESTINATIONS.flatMap((destination) =>
      destination.shortcutId === undefined ? [] : [destination.shortcutId],
    );
    const listed = shortcutRows({ group: 'navigate' })
      .map((row) => row.first)
      .filter((id) => keyed.includes(id));

    expect(listed).toEqual(keyed.filter((id) => SHORTCUTS[id].group === 'navigate'));
  });

  it('draws the column doors from the list, in rail order', () => {
    const inColumn = RAIL_ORDER.flatMap(({ id }) =>
      DESTINATIONS.filter((destination) => destination.home === 'column' && destination.id === id),
    );

    expect(COLUMN_DOORS.map((door) => door.id)).toEqual(
      inColumn.map((destination) => destination.id),
    );
    expect(COLUMN_DOORS.map((door) => door.label)).toEqual(
      inColumn.map((destination) => destination.label),
    );
    expect(COLUMN_DOORS.map((door) => door.icon)).toEqual(
      inColumn.map((destination) => destination.icon),
    );
    expect(inColumn).toHaveLength(DESTINATIONS.filter(({ home }) => home === 'column').length);
  });

  it('gives every place of the rail a group and a non-empty meaning', () => {
    const places = DESTINATIONS.filter(({ home }) => home === 'column' || home === 'foot');

    places.forEach((destination) => {
      expect(destination.meaning?.trim().length ?? 0).toBeGreaterThan(0);
      expect(destination.group).toBeDefined();
    });
    expect(HELP_PLACE.meaning.trim().length).toBeGreaterThan(0);
  });

  it('keeps the meanings of section 3 for the places', () => {
    expect(destinationOf({ id: 'home' }).meaning).toBe(
      'What waits for you today, what runs, what is left.',
    );
    expect(destinationOf({ id: 'impact' }).meaning).toBe('What got done, and what it cost.');
    expect(destinationOf({ id: 'connections' }).meaning).toBe(
      'Agents, calendar and tools you connected.',
    );
    expect(destinationOf({ id: 'terminal' }).meaning).toBe('A shell on this branch or workspace.');
  });

  it('orders the places Home, Board, Tasks, Chat, Mail, Team, Calendar, Workspace, Voice, Workflows, Impact, Accounts, Settings, Help', () => {
    expect(PLACE_ORDER).toEqual([
      'home',
      'board',
      'inbox',
      'chat',
      'mail',
      'team',
      'calendar',
      'workspacePage',
      'voice',
      'workflows',
      'impact',
      'connections',
      'settings',
      'help',
    ]);
  });

  it('runs the rail groups every day, reference, set up, each place in the group it declares', () => {
    const groupOf = (id: (typeof PLACE_ORDER)[number]) =>
      id === 'help' ? HELP_PLACE.group : destinationOf({ id }).group;
    const groups = PLACE_ORDER.map(groupOf);

    expect(groups).toEqual([
      'daily',
      'daily',
      'daily',
      'daily',
      'daily',
      'daily',
      'daily',
      'daily',
      'daily',
      'reference',
      'reference',
      'setup',
      'setup',
      'setup',
    ]);
  });

  it('has no isReference flag left', () => {
    expect(DESTINATIONS.every((destination) => !('isReference' in destination))).toBe(true);
  });
});
