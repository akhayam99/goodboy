import { describe, expect, it } from 'vitest';
import {
  LEAD_EDIT_MAX_FILES,
  LEAD_EDIT_MAX_LINES,
  isSafeEditPath,
  leadEditBoundsOf,
} from './leadEditBoundsOf';
import type { LeadEditPart } from './leadEditSpec';

const part = (fields: Partial<LeadEditPart> = {}): LeadEditPart => ({
  file: 'README.md',
  oldText: 'recieve',
  newText: 'receive',
  ...fields,
});

const lines = (count: number): string =>
  Array.from({ length: count }, (_, i) => `l${i}`).join('\n');

describe('leadEditBoundsOf', () => {
  it('accepts a one word fix and counts its file and its line', () => {
    expect(leadEditBoundsOf({ edits: [part()] })).toEqual({
      kind: 'ok',
      files: ['README.md'],
      lines: 1,
    });
  });

  it('accepts exactly 3 files', () => {
    const edits = ['a.md', 'b.md', 'c.md'].map((file) => part({ file }));

    expect(leadEditBoundsOf({ edits }).kind).toBe('ok');
    expect(LEAD_EDIT_MAX_FILES).toBe(3);
  });

  it('refuses a 4th file as too big', () => {
    const edits = ['a.md', 'b.md', 'c.md', 'd.md'].map((file) => part({ file }));

    expect(leadEditBoundsOf({ edits })).toMatchObject({ kind: 'refused', code: 'edit_too_big' });
  });

  it('counts two edits in one file as one file', () => {
    const edits = [part(), part({ oldText: 'seperate', newText: 'separate' })];

    expect(leadEditBoundsOf({ edits })).toMatchObject({
      kind: 'ok',
      files: ['README.md'],
      lines: 2,
    });
  });

  it('accepts exactly 30 lines and refuses the 31st', () => {
    const at = leadEditBoundsOf({ edits: [part({ oldText: lines(30), newText: 'x' })] });
    const past = leadEditBoundsOf({ edits: [part({ oldText: lines(31), newText: 'x' })] });

    expect(at.kind).toBe('ok');
    expect(past).toMatchObject({ kind: 'refused', code: 'edit_too_big' });
    expect(LEAD_EDIT_MAX_LINES).toBe(30);
  });

  it('counts the longer side of an edit, so an added block is not free', () => {
    const edits = [part({ oldText: 'one', newText: lines(31) })];

    expect(leadEditBoundsOf({ edits })).toMatchObject({ kind: 'refused', code: 'edit_too_big' });
  });

  it('adds the lines of every edit together', () => {
    const edits = [
      part({ file: 'a.md', oldText: lines(16), newText: 'x' }),
      part({ file: 'b.md', oldText: lines(15), newText: 'x' }),
    ];

    expect(leadEditBoundsOf({ edits })).toMatchObject({ kind: 'refused', code: 'edit_too_big' });
  });

  it.each(['package.json', 'apps/web/pnpm-lock.yaml', 'Cargo.toml'])(
    'refuses the dependency file %s',
    (file) => {
      expect(leadEditBoundsOf({ edits: [part({ file })] })).toMatchObject({
        kind: 'refused',
        code: 'edit_refused',
      });
    },
  );

  it.each(['.github/workflows/ci.yml', '.husky/pre-commit', 'CODEOWNERS', '.github/CODEOWNERS'])(
    'refuses the protected file %s',
    (file) => {
      expect(leadEditBoundsOf({ edits: [part({ file })] })).toMatchObject({
        kind: 'refused',
        code: 'edit_refused',
      });
    },
  );

  it('refuses an edit that changes nothing', () => {
    expect(leadEditBoundsOf({ edits: [part({ newText: 'recieve' })] })).toMatchObject({
      kind: 'refused',
      code: 'edit_refused',
    });
  });

  it.each([
    '/etc/hosts',
    '../outside.md',
    'docs/../../x.md',
    '.git/config',
    'a\\b.md',
    'C:/x.md',
    'a//b.md',
    '',
  ])('refuses the path %s', (file) => {
    expect(isSafeEditPath({ path: file })).toBe(false);
    expect(leadEditBoundsOf({ edits: [part({ file })] })).toMatchObject({ kind: 'refused' });
  });
});
