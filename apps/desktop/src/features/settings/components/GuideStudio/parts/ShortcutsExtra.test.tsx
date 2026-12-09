// @vitest-environment happy-dom
vi.mock('../../../../../shared/platform', () => ({ currentPlatform: () => 'darwin' }));

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { SHORTCUTS, shortcutGlyphs } from '../../../../../shared/keyboard/registry';
import { ShortcutsExtra } from './ShortcutsExtra';

afterEach(cleanup);

describe('ShortcutsExtra', () => {
  it('teaches six keys: Search or run, Find, and one for each plane', () => {
    render(<ShortcutsExtra />);

    const rows = screen.getAllByRole('listitem');

    expect(rows.map((row) => row.textContent)).toEqual([
      `${SHORTCUTS['palette.open'].label}${shortcutGlyphs('palette.open')}`,
      `${SHORTCUTS['find.view'].label}${shortcutGlyphs('find.view')}`,
      `${SHORTCUTS['session.new'].label}${shortcutGlyphs('session.new')}`,
      `${SHORTCUTS['search.open'].label}${shortcutGlyphs('search.open')}`,
      `${SHORTCUTS['lens.overview'].label}${shortcutGlyphs('lens.overview')}`,
      `${SHORTCUTS['place.2'].label}${shortcutGlyphs('place.2')}`,
    ]);
    expect(shortcutGlyphs('find.view')).toBe('⌘F');
    expect(shortcutGlyphs('search.open')).toBe('⌘⇧F');
  });
});
