import { describe, expect, it } from 'vitest';
import { leadEditLineOf } from './leadEditLineOf';

describe('leadEditLineOf', () => {
  it('names the one file and its lines', () => {
    expect(leadEditLineOf({ files: [{ path: 'README.md', added: 1, removed: 1 }] })).toBe(
      'README.md +1 -1',
    );
  });

  it('counts the files and adds the lines of several', () => {
    expect(
      leadEditLineOf({
        files: [
          { path: 'README.md', added: 1, removed: 1 },
          { path: 'docs/webhooks.md', added: 4, removed: 2 },
        ],
      }),
    ).toBe('2 files +5 -3');
  });
});
