// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { resolveActions } from '../resolveActions';
import { DIFF_FILE_KIND, type DiffFileFacts } from './diffFile';

const noop = () => undefined;

const FULL: DiffFileFacts = {
  path: 'src/importer.ts',
  onOpenInEditor: noop,
  onShowWhole: noop,
  onComment: noop,
  restore: { base: 'develop', run: noop },
};

const NOTHING: DiffFileFacts = {
  path: 'src/importer.ts',
  onOpenInEditor: null,
  onShowWhole: null,
  onComment: null,
  restore: null,
};

type FactsParams = {
  readonly facts: DiffFileFacts;
};

const rowsOf = ({ facts }: FactsParams) =>
  resolveActions({ definitions: DIFF_FILE_KIND.actions, facts });

describe('the menu of a file in Changes', () => {
  it('holds its five rows on an own branch, with the real base in Restore', () => {
    const rows = rowsOf({ facts: FULL });
    expect(rows.map(({ id }) => id)).toEqual([
      'diffFile.openInEditor',
      'diffFile.showWhole',
      'diffFile.comment',
      'diffFile.restore',
      'diffFile.copyPath',
    ]);
    expect(rows.find(({ id }) => id === 'diffFile.restore')?.label).toBe('Restore from develop');
  });

  it('leaves Restore out of a page that can not write', () => {
    expect(rowsOf({ facts: NOTHING }).map(({ id }) => id)).toEqual(['diffFile.copyPath']);
  });
});
