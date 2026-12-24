import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

type FileParams = {
  readonly file: string;
};

type SourceParams = {
  readonly source: string;
};

const sourceOf = ({ file }: FileParams): string => readFileSync(join(__dirname, file), 'utf8');

const headOf = ({ source }: SourceParams): string => {
  const start = source.indexOf('const head = (');
  const end = source.indexOf('const detail = (');
  return source.slice(start, end);
};

describe('the branch page head', () => {
  it('holds no job banner, so a job never changes its height', () => {
    const slot = headOf({ source: sourceOf({ file: 'index.tsx' }) });
    const head = `${slot}${sourceOf({ file: 'BranchPageHead.tsx' })}`;

    expect(slot).toContain('<BranchPageHead');
    expect(head).toContain('<BranchHeader');
    expect(head).toContain('<BranchTabStrip');
    expect(head).not.toContain('JobBanner');
    expect(head).not.toContain('RebaseStopPanel');
  });

  it('draws the job banner first in the body, under the head', () => {
    const body = sourceOf({ file: 'BranchBodyTop.tsx' });

    expect(body.indexOf('<JobBanner')).toBeGreaterThan(-1);
    expect(body.indexOf('<JobBanner')).toBeLessThan(body.indexOf('<BranchNotices'));
  });
});
