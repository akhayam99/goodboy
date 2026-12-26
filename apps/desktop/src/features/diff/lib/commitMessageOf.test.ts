// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { UncommittedFile } from '../../worktree/uncommittedFiles';
import { commitMessageOf } from './commitMessageOf';

const LOCK: UncommittedFile = { path: 'pnpm-lock.yaml', isUntracked: false, content: '100644:a1' };
const LEDGER: UncommittedFile = {
  path: 'src/ledger.ts',
  isUntracked: false,
  content: '100644:b2',
};
const RESTORED = [
  { path: 'pnpm-lock.yaml', base: 'main', content: '100644:a1' },
  { path: 'src/ledger.ts', base: 'main', content: '100644:b2' },
];

describe('commitMessageOf', () => {
  it('names what was restored and from where', () => {
    expect(commitMessageOf({ files: [LOCK], restored: RESTORED })).toBe(
      'Restore pnpm-lock.yaml from main',
    );
    expect(commitMessageOf({ files: [LOCK, LEDGER], restored: RESTORED })).toBe(
      'Restore 2 files from main',
    );
  });

  it('stays empty when one ticked change came from somewhere else', () => {
    const edited = { ...LEDGER, content: '100644:c3' };
    expect(commitMessageOf({ files: [LOCK, edited], restored: RESTORED })).toBe('');
    expect(commitMessageOf({ files: [], restored: RESTORED })).toBe('');
  });
});
