// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';

const { platform } = vi.hoisted(() => ({ platform: { current: 'darwin' as 'darwin' | 'linux' } }));

vi.mock('../platform', () => ({ currentPlatform: () => platform.current }));

import { SHORTCUTS, formatCombo, shortcutGlyphs, shortcutRangeGlyphs } from './registry';
import { SHORTCUT_SCOPE_LABEL } from './shortcutScopeLabel';
import type { ShortcutEntry } from './registry';
import { RESERVED_COMBOS } from './overrides/reservedCombos';

const entries: ReadonlyArray<readonly [string, ShortcutEntry]> = Object.entries(SHORTCUTS);

const SCOPED_RESERVED: Readonly<Record<string, string>> = {
  'review.selectAll': 'cmd+KeyA',
  'selection.all': 'cmd+KeyA',
};

const domainOf = (entry: ShortcutEntry): string => entry.scope ?? 'global';

afterEach(() => {
  platform.current = 'darwin';
});

describe('shortcut registry', () => {
  it('binds every combo exactly once inside its scope', () => {
    const seen = new Map<string, string>();
    for (const [id, entry] of entries) {
      const slot = `${domainOf(entry)}|${entry.combo}`;
      const clash = seen.get(slot);
      expect(
        clash,
        `${id} and ${clash} both bind ${entry.combo} in ${domainOf(entry)}`,
      ).toBeUndefined();
      seen.set(slot, id);
    }
  });

  it('gives cmd+N one meaning per place: new session, or new where you are', () => {
    const byScope = new Map(
      entries
        .filter(([, entry]) => entry.combo === 'cmd+KeyN')
        .map(([id, entry]) => [domainOf(entry), id] as const),
    );

    expect(Object.fromEntries(byScope)).toEqual({
      global: 'session.new',
      ask: 'ask.reset',
      overview: 'overview.newHere',
      chatPage: 'chat.newHere',
      terminalPanel: 'terminal.newHere',
      workspaces: 'home.newWorkspace',
    });
    expect(SHORTCUTS['ask.reset'].label).toBe('New question');
    expect(SHORTCUTS['chat.newHere'].label).toBe('New chat');
    expect(SHORTCUTS['terminal.newHere'].label).toBe('New terminal');
    expect(SHORTCUTS['home.newWorkspace'].label).toBe('New workspace');
  });

  it('lets only scoped undo and scoped new override their global chord', () => {
    const globals = new Map(
      entries
        .filter(([, entry]) => entry.scope === undefined)
        .map(([id, entry]) => [entry.combo, id]),
    );
    for (const [id, entry] of entries) {
      if (entry.scope === undefined) {
        continue;
      }
      const shadowed = globals.get(entry.combo);
      const globalEntry = entries.find(([candidate]) => candidate === shadowed)?.[1];
      if (
        entry.combo === 'cmd+KeyZ' &&
        entry.yieldsToText === true &&
        globalEntry?.yieldsToText === true
      ) {
        continue;
      }
      if (entry.combo === 'cmd+KeyN' && shadowed === 'session.new') {
        continue;
      }
      if (id === 'terminal.closeTab' && shadowed === 'app.close') {
        continue;
      }
      if (id.startsWith('terminal.tab') && shadowed?.startsWith('place.') === true) {
        continue;
      }
      if (id === 'browser.address' && shadowed === 'ask.open') {
        continue;
      }
      if (id === 'browser.closeTab' && shadowed === 'app.close') {
        continue;
      }
      if (entry.combo === 'Escape' && shadowed === 'nav.crumbUp') {
        continue;
      }
      if (
        (id === 'terminal.prevTab' && shadowed === 'session.prev') ||
        (id === 'terminal.nextTab' && shadowed === 'session.next') ||
        (id === 'browser.prevTab' && shadowed === 'session.prev') ||
        (id === 'browser.nextTab' && shadowed === 'session.next')
      ) {
        continue;
      }
      expect(shadowed, `${id} in ${entry.scope} shadows ${shadowed}`).toBeUndefined();
    }
  });

  it('names a place for every scope in the page captions', () => {
    for (const [id, entry] of entries) {
      if (entry.scope !== undefined) {
        expect(SHORTCUT_SCOPE_LABEL[entry.scope], `${id} has no caption`).not.toBe('');
      }
    }
  });

  it('puts every list key in the lists group, on the list scope', () => {
    const list = entries.filter(([id]) => id.startsWith('list.'));
    expect(list.length).toBeGreaterThan(0);
    for (const [id, entry] of list) {
      expect(entry.group, `${id} is not in the lists group`).toBe('lists');
      expect(entry.scope, `${id} is not on the list scope`).toBe('list');
    }
  });

  it('puts every selection key in the selection group, on the selection scope', () => {
    const selection = entries.filter(([id]) => id.startsWith('selection.'));
    expect(selection.map(([id]) => id)).toEqual([
      'selection.toggle',
      'selection.all',
      'selection.clear',
      'selection.delete',
    ]);
    for (const [id, entry] of selection) {
      expect(entry.group, `${id} is not in the selection group`).toBe('selection');
      expect(entry.scope, `${id} is not on the selection scope`).toBe('selection');
    }
  });

  it('spells the selection keys the way a person reads them', () => {
    platform.current = 'darwin';
    expect(shortcutGlyphs('selection.toggle')).toBe('X');
    expect(shortcutGlyphs('selection.all')).toBe('⌘A');
    expect(shortcutGlyphs('selection.clear')).toBe('⎋');
    expect(shortcutGlyphs('selection.delete')).toBe('⌫');

    platform.current = 'linux';
    expect(shortcutGlyphs('selection.all')).toBe('Ctrl+A');
    expect(shortcutGlyphs('selection.clear')).toBe('Esc');
    expect(shortcutGlyphs('selection.delete')).toBe('Delete');
  });

  it('gives each composer chip one key of its own, effort being the new one', () => {
    const chipKeys = ['session.model', 'session.effort', 'session.permissions'] as const;
    const combos = chipKeys.map((id) => SHORTCUTS[id].combo);

    expect(combos).toEqual(['cmd+shift+KeyM', 'cmd+shift+KeyE', 'cmd+shift+KeyP']);
    expect(new Set(combos).size).toBe(chipKeys.length);
    expect(
      entries.filter(([, entry]) => entry.combo === 'cmd+shift+KeyE').map(([id]) => id),
    ).toEqual(['session.effort']);
  });

  it('binds every combo exactly once off macOS too, with per-OS combos resolved', () => {
    const seen = new Map<string, string>();
    for (const [id, entry] of entries) {
      const combo: string = entry.offMacCombo ?? entry.combo.replace('cmd', 'ctrl');
      const slot = `${domainOf(entry)}|${combo}`;
      const clash = seen.get(slot);
      expect(clash, `${id} and ${clash} both bind ${combo} off macOS`).toBeUndefined();
      seen.set(slot, id);
    }
  });

  it('renders the per-OS combo where the platform has one', () => {
    platform.current = 'darwin';
    expect(shortcutGlyphs('terminal.newTab')).toBe('⌘T');

    platform.current = 'linux';
    expect(shortcutGlyphs('terminal.newTab')).toBe('Ctrl+Shift+T');
  });

  it('names the Branch tab chords Review, Changes and Pull request, and the page Overview', () => {
    expect(SHORTCUTS['lens.review'].label).toBe('Review');
    expect(SHORTCUTS['lens.files'].label).toBe('Changes');
    expect(SHORTCUTS['lens.pr'].label).toBe('Pull request');
    expect(SHORTCUTS['lens.overview'].label).toBe('Overview');
    expect(shortcutGlyphs('lens.review')).toBe('⌘⌥R');
    expect(shortcutGlyphs('lens.files')).toBe('⌘⌥F');
  });

  it('scopes the review and diff keys to the Review and Changes tabs', () => {
    expect(SHORTCUT_SCOPE_LABEL.review).toBe('On the Review tab');
    expect(SHORTCUT_SCOPE_LABEL.diff).toBe('On the Changes tab');
    expect(SHORTCUT_SCOPE_LABEL.pullRequest).toBe('On the Pull request tab');
  });

  it('retires no label that still names Diff as a page', () => {
    const labels = entries.map(([, entry]) => entry.label);
    expect(labels.filter((label) => /^Diff$/.test(label))).toEqual([]);
    expect(
      Object.values(SHORTCUT_SCOPE_LABEL).filter((label) => /Review view|Diff view/.test(label)),
    ).toEqual([]);
  });

  it('gives the comments tab exactly one chord', () => {
    const reviewLensIds = entries
      .filter(([id, entry]) => entry.plane === 'lens' && id.startsWith('lens.'))
      .filter(([, entry]) => entry.label === 'Review')
      .map(([id]) => id);

    expect(reviewLensIds).toEqual(['lens.review']);
  });

  it('never binds a combo macOS reserves, or the text field owns', () => {
    for (const [id, entry] of entries) {
      if (
        (entry.combo === 'cmd+KeyZ' ||
          entry.combo === 'cmd+shift+KeyZ' ||
          entry.combo === 'cmd+ArrowUp') &&
        entry.yieldsToText === true
      ) {
        continue;
      }
      if (SCOPED_RESERVED[id] === entry.combo && entry.scope !== undefined) {
        continue;
      }
      expect(RESERVED_COMBOS, `${id} binds the reserved ${entry.combo}`).not.toContain(entry.combo);
    }
  });

  it('spells every combo with a physical code, never a character', () => {
    for (const [id, entry] of entries) {
      const key = entry.combo.split('+').at(-1) ?? '';
      expect(
        /^(Key[A-Z]|Digit[0-9]|F[0-9]{1,2}|Comma|Period|Slash|Minus|Equal|Backquote|BracketLeft|BracketRight|Backspace|Delete|Escape|Enter|Tab|Arrow(Up|Down|Left|Right))$/.test(
          key,
        ),
        `${id} uses ${key}, which is a character rather than a key code`,
      ).toBe(true);
    }
  });

  it('keeps every combo on the modifier plane its entry claims', () => {
    for (const [id, entry] of entries) {
      const parts = entry.combo.split('+');
      const shape = `${parts.includes('shift') ? 'shift' : ''}${parts.includes('alt') ? 'alt' : ''}`;
      const expected = { app: '', session: 'shift', lens: 'alt', pane: '' }[entry.plane];
      expect(shape, `${id} is on the ${entry.plane} plane but reads ${entry.combo}`).toBe(expected);
    }
  });

  it('keeps the eight retired chords out of the registry, one place for one key', () => {
    const retired = [
      'report.open',
      'app.reload',
      'session.board',
      'session.terminal',
      'lens.linear',
      'lens.gitlab_issues',
      'lens.jira_issues',
      'lens.slack_threads',
      'browser.find',
    ];
    expect(retired.filter((id) => Object.hasOwn(SHORTCUTS, id))).toEqual([]);
    const combos = entries.map(([, entry]) => entry.combo);
    for (const gone of ['cmd+KeyI', 'cmd+shift+KeyR', 'cmd+shift+KeyH', 'cmd+alt+KeyT']) {
      expect(combos, `${gone} is back`).not.toContain(gone);
    }
  });

  it('puts Find on the bare command plane and Search everything on the shift plane', () => {
    platform.current = 'darwin';
    expect(shortcutGlyphs('find.view')).toBe('⌘F');
    expect(shortcutGlyphs('search.open')).toBe('⌘⇧F');
    expect(SHORTCUTS['find.view'].plane).toBe('app');
    expect(SHORTCUTS['search.open'].plane).toBe('session');
    platform.current = 'linux';
    expect(shortcutGlyphs('find.view')).toBe('Ctrl+F');
    expect(shortcutGlyphs('search.open')).toBe('Ctrl+Shift+F');
    platform.current = 'darwin';
  });

  it('renders combos as macOS glyphs on darwin', () => {
    platform.current = 'darwin';

    expect(shortcutGlyphs('palette.open')).toBe('⌘K');
    expect(shortcutGlyphs('session.delete')).toBe('⌘⇧⌫');
    expect(shortcutGlyphs('session.spawned')).toBe('⌘⌥A');
    expect(shortcutGlyphs('workspace.1')).toBe('⌘1');
    expect(formatCombo('cmd+BracketLeft')).toBe('⌘[');
    expect(formatCombo('cmd+Enter')).toBe('⌘↵');
  });

  it('renders combos as named ctrl keys off darwin', () => {
    platform.current = 'linux';

    expect(shortcutGlyphs('palette.open')).toBe('Ctrl+K');
    expect(shortcutGlyphs('session.delete')).toBe('Ctrl+Shift+Backspace');
    expect(shortcutGlyphs('session.spawned')).toBe('Ctrl+Shift+Alt+A');
    expect(shortcutGlyphs('workspace.1')).toBe('Ctrl+1');
    expect(formatCombo('cmd+BracketLeft')).toBe('Ctrl+[');
    expect(formatCombo('cmd+Enter')).toBe('Ctrl+Enter');
  });

  it('never shows the command glyph off darwin', () => {
    platform.current = 'linux';

    for (const [id, entry] of entries) {
      expect(formatCombo(entry.combo), `${id} still renders a macOS glyph`).not.toMatch(
        /[⌘⌥⇧⌃⌫⎋↵␣]/,
      );
    }
  });

  it('gives every cmd+alt entry a Linux chord that is not a bare Ctrl+Alt', () => {
    const withAlt = entries.filter(([, entry]) => entry.combo.split('+').includes('alt'));

    expect(withAlt.length).toBeGreaterThan(0);
    for (const [id, entry] of withAlt) {
      const offMac = entry.offMacCombo;
      expect(offMac, `${id} has no offMacCombo for ${entry.combo}`).toBeDefined();
      const parts = (offMac ?? '').split('+');
      expect(
        parts.includes('ctrl') && parts.includes('shift') && parts.includes('alt'),
        `${id} reads ${offMac} off macOS, which a Linux desktop may take`,
      ).toBe(true);
      expect(parts.at(-1), `${id} changes its key off macOS`).toBe(entry.combo.split('+').at(-1));
    }
  });

  it('spells the Linux view chords with Ctrl, Shift and Alt together', () => {
    platform.current = 'linux';
    expect(shortcutGlyphs('lens.scripts')).toBe('Ctrl+Shift+Alt+S');
    expect(shortcutGlyphs('lens.pr')).toBe('Ctrl+Shift+Alt+1');
    platform.current = 'darwin';
    expect(shortcutGlyphs('lens.scripts')).toBe('⌘⌥S');
  });

  it('keeps each family contiguous inside one group', () => {
    const widened: ReadonlyArray<readonly [string, ShortcutEntry]> = entries;
    const families = new Set(widened.flatMap(([, entry]) => entry.family ?? []));
    for (const family of families) {
      const indexes = widened.flatMap(([, entry], index) =>
        entry.family === family ? [index] : [],
      );
      const groups = new Set(indexes.map((index) => widened[index]?.[1].group));
      const start = indexes[0] ?? 0;
      expect(groups.size, `${family} spans more than one group`).toBe(1);
      expect(
        indexes.every((value, offset) => value === start + offset),
        `${family} is not contiguous`,
      ).toBe(true);
    }
  });

  it('spells a family range once, with the shared modifiers up front', () => {
    platform.current = 'darwin';
    expect(shortcutRangeGlyphs({ first: 'workspace.1', last: 'workspace.9' })).toBe('⌘1-9');
    expect(shortcutRangeGlyphs({ first: 'palette.open', last: 'palette.open' })).toBe('⌘K');

    platform.current = 'linux';
    expect(shortcutRangeGlyphs({ first: 'workspace.1', last: 'workspace.9' })).toBe('Ctrl+1-9');
  });

  it('gives the session switcher and the next session that needs you chords nobody else binds', () => {
    for (const id of ['session.switcher', 'session.switcherBack', 'session.nextNeedsYou']) {
      const combo = SHORTCUTS[id as keyof typeof SHORTCUTS].combo;
      const sharing = entries.filter(([, entry]) => entry.combo === combo).map(([other]) => other);
      expect(sharing, `${combo} is bound by more than ${id}`).toEqual([id]);
    }
  });

  it('keeps the new chords off every combo macOS and the text field own', () => {
    for (const id of ['session.switcher', 'session.switcherBack', 'session.nextNeedsYou']) {
      const combo = SHORTCUTS[id as keyof typeof SHORTCUTS].combo;
      expect(RESERVED_COMBOS).not.toContain(combo);
    }
  });

  it('spells the new chords the way a person reads them', () => {
    platform.current = 'darwin';
    expect(shortcutGlyphs('session.switcher')).toBe('⌃Tab');
    expect(shortcutGlyphs('session.switcherBack')).toBe('⌃⇧Tab');
    expect(shortcutGlyphs('session.nextNeedsYou')).toBe('⌘⌥↓');

    platform.current = 'linux';
    expect(shortcutGlyphs('session.switcher')).toBe('Ctrl+Tab');
    expect(shortcutGlyphs('session.switcherBack')).toBe('Ctrl+Shift+Tab');
    expect(shortcutGlyphs('session.nextNeedsYou')).toBe('Ctrl+Shift+Alt+Down');
  });
});

describe('the Runs keys and the window close keys', () => {
  it('names each key after the place it opens or the thing it closes', () => {
    expect(SHORTCUTS['lens.workflows'].label).toBe('Runs');
    expect(SHORTCUTS['session.spawned'].label).toBe('Running agents');
    expect(SHORTCUTS['slot.close'].label).toBe('Close the panel');
    expect(SHORTCUTS['app.close'].label).toBe('Close or go back');
  });
});
