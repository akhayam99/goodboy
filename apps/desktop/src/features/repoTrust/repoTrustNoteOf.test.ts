import { describe, expect, it } from 'vitest';
import { repoTrustNoteOf } from './repoTrustNoteOf';

describe('repoTrustNoteOf', () => {
  it('points an undecided repository to the Rules tab of Workspace', () => {
    const inspection = {
      repoKey: 'ledger-core',
      state: 'ask',
      files: [],
      digest: null,
      isOutside: false,
    } as const;

    expect(repoTrustNoteOf({ inspection })).toContain('Workspace, Rules');
  });
});
