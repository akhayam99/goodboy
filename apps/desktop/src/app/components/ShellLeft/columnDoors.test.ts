// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import { COLUMN_DOORS, openColumnDoor } from './columnDoors';

describe('the column doors', () => {
  it('names the tracker door Tasks and keeps its id', () => {
    const door = COLUMN_DOORS.find((entry) => entry.id === 'inbox');

    expect(door?.label).toBe('Tasks');
  });

  it('draws every door with a glyph from the concept registry', () => {
    const registry = new Set<unknown>(Object.values(CONCEPT_ICONS));

    expect(COLUMN_DOORS.filter((entry) => !registry.has(entry.icon))).toEqual([]);
  });

  it('keeps the running stage glyph off the Board door', () => {
    const door = COLUMN_DOORS.find((entry) => entry.id === 'board');

    expect(door?.icon).toBe(CONCEPT_ICONS.board);
    expect(CONCEPT_ICONS.board).not.toBe(CONCEPT_ICONS.stageRunning);
  });

  it('lists the nine places in rail order, Home first, with no Workflows, Impact, tool or Ports door', () => {
    expect(COLUMN_DOORS.map((entry) => entry.label)).toEqual([
      'Home',
      'Board',
      'Tasks',
      'Chat',
      'Mail',
      'Team',
      'Calendar',
      'Workspace',
      'Accounts',
    ]);
  });

  it('puts every day first, then set up', () => {
    expect(COLUMN_DOORS.map((entry) => entry.group)).toEqual([
      'daily',
      'daily',
      'daily',
      'daily',
      'daily',
      'daily',
      'daily',
      'daily',
      'setup',
    ]);
  });

  it('gives every door a non-empty meaning of fewer than twelve words', () => {
    COLUMN_DOORS.forEach((entry) => {
      expect(entry.meaning.length).toBeGreaterThan(0);
      expect(entry.meaning.split(/\s+/).length).toBeLessThan(12);
    });
  });

  it('draws the full name on every door, with no short rail word', () => {
    expect(COLUMN_DOORS.every((entry) => !('word' in entry))).toBe(true);
  });

  it('puts Mail, Team and Calendar after Chat, Calendar with its own glyph, in the daily group', () => {
    const ids = COLUMN_DOORS.map((entry) => entry.id);
    const door = COLUMN_DOORS.find((entry) => entry.id === 'calendar');

    expect(ids.slice(ids.indexOf('chat') + 1, ids.indexOf('calendar') + 1)).toEqual([
      'mail',
      'team',
      'calendar',
    ]);
    expect(door?.icon).toBe(CONCEPT_ICONS.calendar);
    expect(door?.group).toBe('daily');
  });

  it('opens the Calendar door through its own action', () => {
    const actions = {
      openHome: vi.fn(),
      openBoard: vi.fn(),
      openInbox: vi.fn(),
      openChat: vi.fn(),
      openNewChat: vi.fn(),
      openMail: vi.fn(),
      openTeam: vi.fn(),
      openCalendar: vi.fn(),
      openWorkspacePage: vi.fn(),
      openConnections: vi.fn(),
      openSettings: vi.fn(),
      openChangelog: vi.fn(),
    };
    openColumnDoor({ id: 'calendar', actions });

    expect(actions.openCalendar).toHaveBeenCalledOnce();
    expect(actions.openConnections).not.toHaveBeenCalled();
  });

  it('puts Workspace after Calendar in the daily group', () => {
    const ids = COLUMN_DOORS.map((entry) => entry.id);
    const door = COLUMN_DOORS.find((entry) => entry.id === 'workspacePage');

    expect(ids.indexOf('workspacePage')).toBe(ids.indexOf('calendar') + 1);
    expect(door?.icon).toBe(CONCEPT_ICONS.workspace);
    expect(door?.group).toBe('daily');
    expect(door?.shortcutId).toBe('place.6');
  });

  it('opens the Workspace door through its own action', () => {
    const actions = {
      openHome: vi.fn(),
      openBoard: vi.fn(),
      openInbox: vi.fn(),
      openChat: vi.fn(),
      openNewChat: vi.fn(),
      openMail: vi.fn(),
      openTeam: vi.fn(),
      openCalendar: vi.fn(),
      openWorkspacePage: vi.fn(),
      openConnections: vi.fn(),
      openSettings: vi.fn(),
      openChangelog: vi.fn(),
    };
    openColumnDoor({ id: 'workspacePage', actions });

    expect(actions.openWorkspacePage).toHaveBeenCalledOnce();
    expect(actions.openCalendar).not.toHaveBeenCalled();
  });

  it('draws no Voice door, so the page opens from the palette only', () => {
    expect(COLUMN_DOORS.map((entry) => entry.id)).not.toContain('voice');
    expect(COLUMN_DOORS.map((entry) => entry.label)).not.toContain('Voice');
  });

  it('draws Accounts at full weight with the plug glyph, last of the doors, in set up', () => {
    const door = COLUMN_DOORS.find((entry) => entry.id === 'connections');

    expect(COLUMN_DOORS.at(-1)?.id).toBe('connections');
    expect(door?.icon).toBe(CONCEPT_ICONS.connections);
    expect(door?.group).toBe('setup');
    expect(door?.shortcutId).toBe('place.7');
  });

  it('keeps the chord each door had, with nine for Mail and zero for Team', () => {
    expect(COLUMN_DOORS.map((door) => door.shortcutId)).toEqual([
      'place.1',
      'place.2',
      'place.3',
      'place.4',
      'place.9',
      'place.10',
      'place.5',
      'place.6',
      'place.7',
    ]);
  });
});
