// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { askWithFileOf } from './askWithFileOf';

describe('askWithFileOf', () => {
  it('keeps the user ask first and appends the file attachment block after it', () => {
    expect(
      askWithFileOf({
        ask: 'Summarize what this file says.',
        relPath: 'docs/report.md',
        absolutePath: '/work/ledger-core/docs/report.md',
      }),
    ).toBe(
      [
        'Summarize what this file says.',
        '',
        '**Attached** (this message) read each path with your Read tool before relying on it:',
        '- docs/report.md (/work/ledger-core/docs/report.md)',
      ].join('\n'),
    );
  });
});
