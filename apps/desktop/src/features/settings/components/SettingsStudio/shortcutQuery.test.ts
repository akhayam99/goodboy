// @vitest-environment node
vi.mock('../../../../shared/platform', () => ({ currentPlatform: () => 'darwin' }));

import { describe, expect, it, vi } from 'vitest';
import { isShortcutQueryMatch } from './shortcutQuery';

const HAYSTACK = 'Search everything General ⌘⇧F';

describe('isShortcutQueryMatch', () => {
  it('matches words in any order, case aside', () => {
    expect(isShortcutQueryMatch({ haystack: HAYSTACK, query: 'EVERYTHING search' })).toBe(true);
    expect(isShortcutQueryMatch({ haystack: HAYSTACK, query: 'search archive' })).toBe(false);
  });

  it('reads a modifier word as its glyph on a Mac', () => {
    expect(isShortcutQueryMatch({ haystack: HAYSTACK, query: 'cmd shift f' })).toBe(true);
    expect(isShortcutQueryMatch({ haystack: HAYSTACK, query: 'cmd+shift+f' })).toBe(true);
    expect(isShortcutQueryMatch({ haystack: HAYSTACK, query: 'option' })).toBe(false);
  });

  it('matches a glyph typed as it is', () => {
    expect(isShortcutQueryMatch({ haystack: HAYSTACK, query: '⌘⇧F' })).toBe(true);
  });
});
