import { describe, expect, it } from 'vitest';
import { changedPathsOf } from './changedPathsOf';
import { patchSectionsOf } from './patchSectionsOf';

const sectionOf = (path: string, after: string): string =>
  `diff --git a/${path} b/${path}\n--- a/${path}\n+++ b/${path}\n@@ -1 +1 @@\n-before\n+${after}\n`;

describe('patchSectionsOf', () => {
  it('keys each section by the new path', () => {
    const patch = sectionOf('refunds.ts', 'one') + sectionOf('ledger.ts', 'two');

    expect(Array.from(patchSectionsOf({ patch }).keys())).toEqual(['refunds.ts', 'ledger.ts']);
  });

  it('reads nothing from an empty patch', () => {
    expect(patchSectionsOf({ patch: '' }).size).toBe(0);
  });
});

describe('changedPathsOf', () => {
  const base = sectionOf('refunds.ts', 'one') + sectionOf('ledger.ts', 'two');

  it('finds nothing when the patch is the same', () => {
    expect(changedPathsOf({ previous: base, next: base }).size).toBe(0);
  });

  it('finds an edited, an added and a removed file', () => {
    const next = sectionOf('refunds.ts', 'changed') + sectionOf('payments-api.ts', 'new');

    expect(Array.from(changedPathsOf({ previous: base, next })).sort()).toEqual([
      'ledger.ts',
      'payments-api.ts',
      'refunds.ts',
    ]);
  });
});
