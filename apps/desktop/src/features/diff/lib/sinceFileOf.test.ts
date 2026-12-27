import { describe, expect, it } from 'vitest';
import type { FileDiff } from '@goodboy/types';
import { seenBlobOf } from './seenBlobOf';
import { sinceFileOf } from './sinceFileOf';

const FILE: FileDiff = {
  path: 'src/webhooks/applyWebhook.ts',
  status: 'modified',
  additions: 25,
  deletions: 10,
  binary: false,
  hunks: [],
};

const PATCH = [
  'diff --git a/src/webhooks/applyWebhook.ts b/src/webhooks/applyWebhook.ts',
  'index 8e4b7d0..5d2e8b1 100644',
  '--- a/src/webhooks/applyWebhook.ts',
  '+++ b/src/webhooks/applyWebhook.ts',
  '@@ -28,2 +28,3 @@',
  '   }',
  '+  log.warn(error);',
  '   throw error;',
  '',
].join('\n');

describe('sinceFileOf', () => {
  it('keeps the counts of the whole file and the lines that are new, with no old number to comment on', () => {
    const since = sinceFileOf({ file: FILE, patch: PATCH });

    expect([since?.additions, since?.deletions]).toEqual([25, 10]);
    expect(since?.hunks[0]?.lines.map((line) => [line.kind, line.oldLine, line.newLine])).toEqual([
      ['context', null, 28],
      ['add', null, 29],
      ['context', null, 30],
    ]);
  });

  it('gives nothing when nothing changed since', () => {
    expect(sinceFileOf({ file: FILE, patch: '' })).toBeNull();
  });
});

describe('seenBlobOf', () => {
  it('reads the version the patch on screen shows, and nothing for a file it has no version of', () => {
    expect(seenBlobOf({ patch: PATCH, path: FILE.path })).toBe('5d2e8b1');
    expect(seenBlobOf({ patch: PATCH, path: 'src/other.ts' })).toBeNull();
    expect(seenBlobOf({ patch: PATCH.replace('5d2e8b1', '0000000'), path: FILE.path })).toBeNull();
  });
});
