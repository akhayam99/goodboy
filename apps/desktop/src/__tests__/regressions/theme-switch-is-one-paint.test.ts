// @vitest-environment node
import { join, relative } from 'path';
import { describe, expect, it } from 'vitest';
import { sourceText } from '../helpers/sourceText';
import { treeFiles } from '../helpers/treeFiles';

const SRC = join(__dirname, '..', '..');

const SKIPPED: ReadonlySet<string> = new Set(['node_modules', '__tests__']);

const isSource = (name: string): boolean =>
  (name.endsWith('.ts') || name.endsWith('.tsx') || name.endsWith('.css')) &&
  !name.endsWith('.test.ts') &&
  !name.endsWith('.test.tsx');

const FILES: ReadonlyArray<string> = treeFiles({ directory: SRC, skipped: SKIPPED }).filter(
  isSource,
);

const filesMentioning = ({ needle }: { readonly needle: string }): ReadonlyArray<string> =>
  FILES.filter((path) => sourceText({ path }).includes(needle)).map((file) => relative(SRC, file));

describe('a theme switch is one paint', () => {
  it('never wraps the swap in a document view transition', () => {
    expect(filesMentioning({ needle: 'startViewTransition' })).toEqual([]);
  });

  it('keeps every view transition pseudo element and name out of the styles', () => {
    expect(filesMentioning({ needle: 'view-transition' })).toEqual([]);
  });

  it('keeps element transitions off while the palette swaps', () => {
    const styles = sourceText({ path: join(SRC, 'styles.css') });

    expect(styles).toContain('html[data-theme-switching] *,');
    expect(styles).toMatch(
      /html\[data-theme-switching\] \*::after \{\s*transition: none !important;/,
    );
  });

  it('keeps switchTheme the only writer of the stored preference', () => {
    expect(filesMentioning({ needle: 'STORAGE_KEYS.theme' })).toEqual(['shared/lib/theme.ts']);
    expect(filesMentioning({ needle: 'setPreference' })).toEqual([]);
    expect(filesMentioning({ needle: 'toggleTheme' })).toEqual([]);
  });
});
