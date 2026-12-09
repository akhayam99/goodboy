import { describe, expect, it } from 'vitest';
import { DEFAULT_HOME_ENTRIES, defaultHomeEntriesOf } from './defaultHomeLayout';
import { hideHomeWidget } from './hideHomeWidget';
import { neighbourOf } from './neighbourOf';
import { parseHomeLayout } from './parseHomeLayout';
import { serializeHomeLayout } from './serializeHomeLayout';
import { showHomeWidget } from './showHomeWidget';
import { homePaletteEntries } from './homePaletteEntries';
import { trayWidgetsOf } from './trayWidgetsOf';

const raw = (widgets: ReadonlyArray<unknown>, v = 1): string => JSON.stringify({ v, widgets });

describe('defaultHomeEntriesOf', () => {
  it('leaves Next up hidden until a calendar is connected', () => {
    const ids = defaultHomeEntriesOf({ hasCalendar: false }).map((entry) => entry.id);

    expect(ids).not.toContain('nextUp');
    expect(
      trayWidgetsOf({ entries: defaultHomeEntriesOf({ hasCalendar: false }), hasCalendar: true }),
    ).toContain('nextUp');
  });

  it('keeps Next up out of the tray and the palette while no calendar is connected', () => {
    const entries = defaultHomeEntriesOf({ hasCalendar: false });
    const saved = [...entries, { id: 'nextUp' as const, size: 'M' as const }];

    expect(trayWidgetsOf({ entries, hasCalendar: false })).not.toContain('nextUp');
    const keys = homePaletteEntries({ entries: saved, hasCalendar: false }).map(
      (entry) => entry.key,
    );
    expect(keys).not.toContain('home:hide:nextUp');
    expect(keys).not.toContain('home:show:nextUp');
    expect(homePaletteEntries({ entries, hasCalendar: true }).map((entry) => entry.key)).toContain(
      'home:show:nextUp',
    );
    expect(
      homePaletteEntries({ entries: saved, hasCalendar: true }).map((entry) => entry.key),
    ).toContain('home:hide:nextUp');
  });

  it('shows Next up right after Needs you once a calendar is connected', () => {
    const entries = defaultHomeEntriesOf({ hasCalendar: true });
    const ids = entries.map((entry) => entry.id);

    expect(ids.indexOf('nextUp')).toBe(ids.indexOf('needsYou') + 1);
    expect(trayWidgetsOf({ entries, hasCalendar: true })).not.toContain('nextUp');
    expect(ids.filter((id) => id !== 'nextUp')).toEqual(DEFAULT_HOME_ENTRIES.map((e) => e.id));
  });

  it('starts with Sessions to finish, Needs you, Next up and Tasks for you', () => {
    const ids = defaultHomeEntriesOf({ hasCalendar: true }).map((entry) => entry.id);

    expect(ids).toEqual(['sessionsToFinish', 'needsYou', 'nextUp', 'tasksInbox']);
  });

  it('keeps Running now, Usage and Spend in the tray, never on the first Home', () => {
    const entries = defaultHomeEntriesOf({ hasCalendar: true });
    const tray = trayWidgetsOf({ entries, hasCalendar: true });

    expect(tray).toEqual(expect.arrayContaining(['runningNow', 'providerLimits', 'spend']));
    expect(entries.map((entry) => entry.id)).not.toEqual(
      expect.arrayContaining(['runningNow', 'providerLimits', 'spend']),
    );
  });
});

describe('the configuration cards', () => {
  it('stay out of the first Home and wait in the tray', () => {
    const entries = defaultHomeEntriesOf({ hasCalendar: true });
    const ids = entries.map((entry) => entry.id);

    expect(ids).not.toContain('workflowRules');
    expect(ids).not.toContain('workspaceSetup');
    expect(trayWidgetsOf({ entries, hasCalendar: true })).toEqual(
      expect.arrayContaining(['workflowRules', 'workspaceSetup']),
    );
  });

  it('stay on a saved Home that holds them', () => {
    const parsed = parseHomeLayout({
      raw: raw([
        { id: 'needsYou', size: 'M' },
        { id: 'workflowRules', size: 'M' },
        { id: 'workspaceSetup', size: 'S' },
      ]),
    });

    expect(parsed?.map((entry) => entry.id)).toEqual([
      'needsYou',
      'workflowRules',
      'workspaceSetup',
    ]);
    expect(trayWidgetsOf({ entries: parsed ?? [], hasCalendar: true })).not.toContain(
      'workflowRules',
    );
  });
});

describe('a saved Home', () => {
  it('keeps Running now, Usage and Spend as the owner saved them', () => {
    const saved = [
      { id: 'sessionsToFinish', size: 'L' },
      { id: 'runningNow', size: 'M' },
      { id: 'providerLimits', size: 'S' },
      { id: 'spend', size: 'M' },
      { id: 'tasksInbox', size: 'M' },
    ];
    const entries = parseHomeLayout({ raw: raw(saved) });

    expect(entries).toEqual(saved);
    expect(trayWidgetsOf({ entries: entries ?? [], hasCalendar: true })).not.toContain('spend');
  });
});

describe('parseHomeLayout', () => {
  it('reads nothing as no layout', () => {
    expect(parseHomeLayout({ raw: null })).toBeNull();
    expect(parseHomeLayout({ raw: 'not json' })).toBeNull();
    expect(parseHomeLayout({ raw: raw([], 2) })).toBeNull();
    expect(parseHomeLayout({ raw: '{"v":1}' })).toBeNull();
  });

  it('drops an unknown id, a repeated id and keeps the order', () => {
    const entries = parseHomeLayout({
      raw: raw([
        { id: 'spend', size: 'S' },
        { id: 'calendar', size: 'M' },
        { id: 'needsYou', size: 'L' },
        { id: 'spend', size: 'M' },
        'spend',
      ]),
    });

    expect(entries).toEqual([
      { id: 'spend', size: 'S' },
      { id: 'needsYou', size: 'L' },
    ]);
  });

  it('falls back to the default size for an unknown size or one the widget lacks', () => {
    const entries = parseHomeLayout({
      raw: raw([
        { id: 'spend', size: 'XL' },
        { id: 'longRunning', size: 'L' },
        { id: 'tasksInbox' },
      ]),
    });

    expect(entries).toEqual([
      { id: 'spend', size: 'M' },
      { id: 'longRunning', size: 'M' },
      { id: 'tasksInbox', size: 'M' },
    ]);
  });

  it('round trips what it writes, and an empty layout stays empty', () => {
    expect(
      parseHomeLayout({ raw: serializeHomeLayout({ entries: DEFAULT_HOME_ENTRIES }) }),
    ).toEqual(DEFAULT_HOME_ENTRIES);
    expect(parseHomeLayout({ raw: serializeHomeLayout({ entries: [] }) })).toEqual([]);
  });
});

describe('hide and show', () => {
  it('hides an entry and remembers its index and size', () => {
    const result = hideHomeWidget({ entries: DEFAULT_HOME_ENTRIES, id: 'tasksInbox' });

    expect(result?.index).toBe(2);
    expect(result?.size).toBe('M');
    expect(result?.entries.map((entry) => entry.id)).not.toContain('tasksInbox');
    expect(hideHomeWidget({ entries: DEFAULT_HOME_ENTRIES, id: 'longRunning' })).toBeNull();
  });

  it('shows an entry at its index, clamped, or last', () => {
    const base = DEFAULT_HOME_ENTRIES;
    const hidden = hideHomeWidget({ entries: base, id: 'needsYou' });
    const back = showHomeWidget({
      entries: hidden?.entries ?? [],
      id: 'needsYou',
      size: 'M',
      index: hidden?.index,
    });

    expect(back).toEqual(base);
    expect(
      showHomeWidget({ entries: base, id: 'mergedThisWeek', size: 'L', index: 99 })?.at(-1),
    ).toEqual({ id: 'mergedThisWeek', size: 'L' });
    expect(showHomeWidget({ entries: base, id: 'tasksInbox', size: 'M' })).toBeNull();
  });

  it('keeps the tray in catalog order', () => {
    const hidden = hideHomeWidget({ entries: DEFAULT_HOME_ENTRIES, id: 'tasksInbox' });

    expect(trayWidgetsOf({ entries: hidden?.entries ?? [], hasCalendar: true })).toEqual([
      'tasksInbox',
      'runningNow',
      'providerLimits',
      'spend',
      'mergedThisWeek',
      'longRunning',
      'workflowRules',
      'workspaceSetup',
      'nextUp',
    ]);
    expect(trayWidgetsOf({ entries: [], hasCalendar: true })).toHaveLength(11);
    expect(trayWidgetsOf({ entries: [], hasCalendar: false })).toHaveLength(10);
  });

  it('picks the next card for focus, else the previous, else none', () => {
    expect(neighbourOf({ ids: ['spend', 'needsYou'], id: 'spend' })).toBe('needsYou');
    expect(neighbourOf({ ids: ['spend', 'needsYou'], id: 'needsYou' })).toBe('spend');
    expect(neighbourOf({ ids: ['spend'], id: 'spend' })).toBeNull();
  });
});
