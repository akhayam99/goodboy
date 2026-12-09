// @vitest-environment node
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = join(__dirname, '..', '..', '..', '..', '..');
const STORAGE = 'apps/desktop/src/features/storage/components';

const POINTER_ROWS: ReadonlyArray<string> = [
  `${STORAGE}/BranchesSection/BranchRow.tsx`,
  `${STORAGE}/StoragePage/WorktreeRow.tsx`,
  `${STORAGE}/StoragePage/ArtifactRow.tsx`,
];

const sourceOf = ({ path }: { readonly path: string }): string =>
  readFileSync(join(REPO_ROOT, path), 'utf8');

describe('a row that owns the pointer gesture never leaves its text selectable', () => {
  it.each(POINTER_ROWS)('%s marks the pointer and takes the shared unselectable layer', (path) => {
    const source = sourceOf({ path });

    expect(source).toContain('data-pointer="row"');
    expect(source).toContain('ROW_POINTER');
  });

  it.each(POINTER_ROWS)('%s carries no selectable text layer of its own', (path) => {
    expect(sourceOf({ path })).not.toMatch(/select-text|select-auto/);
  });
});
