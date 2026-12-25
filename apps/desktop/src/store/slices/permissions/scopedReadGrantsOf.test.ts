// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { oncePatternText } from '@goodboy/core/permissions';
import { scopedReadGrantsOf } from './scopedReadGrantsOf';

describe('scopedReadGrantsOf', () => {
  it('keeps a scoped read and an exact read, and drops everything else', () => {
    const page = oncePatternText({
      toolName: 'Read',
      input: { file_path: '/work/ledger-core/app/[id]/page.tsx' },
    });
    const command = oncePatternText({ toolName: 'Bash', input: { command: 'rm build/*' } });
    expect(
      scopedReadGrantsOf({ grants: ['Read(//notify-relay/**)', page, command, 'Read', 7, null] }),
    ).toEqual(['Read(//notify-relay/**)', page]);
  });
});
