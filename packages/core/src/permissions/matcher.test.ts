import { describe, expect, it } from 'vitest';
import { compiledToolMatcher, formatToolPattern, parseToolPattern } from './matcher';
import type { PermissionRulePattern } from '@goodboy/types';

describe('parseToolPattern', () => {
  it('bare tool name matches any args', () => {
    const m = parseToolPattern({ pattern: 'Edit' });
    expect(m.matches({ toolName: 'Edit', input: { file_path: '/any/path' } })).toBe(true);
    expect(m.matches({ toolName: 'Edit', input: {} })).toBe(true);
    expect(m.matches({ toolName: 'Bash', input: {} })).toBe(false);
  });

  it('wildcard * matches any tool and args', () => {
    const m = parseToolPattern({ pattern: '*' });
    expect(m.matches({ toolName: 'Edit', input: {} })).toBe(true);
    expect(m.matches({ toolName: 'Bash', input: { command: 'ls' } })).toBe(true);
    expect(m.matches({ toolName: 'AnythingElse', input: null })).toBe(true);
  });

  it('Bash(git:*) matches command with git: prefix (claude colon notation)', () => {
    const m = parseToolPattern({ pattern: 'Bash(git:*)' });
    expect(m.matches({ toolName: 'Bash', input: { command: 'git:status' } })).toBe(true);
    expect(m.matches({ toolName: 'Bash', input: { command: 'git:commit' } })).toBe(true);
    expect(m.matches({ toolName: 'Bash', input: { command: 'ls -la' } })).toBe(false);
    expect(m.matches({ toolName: 'Edit', input: { command: 'git:status' } })).toBe(false);
  });

  it('Bash(git *) matches space-separated git commands', () => {
    const m = parseToolPattern({ pattern: 'Bash(git *)' });
    expect(m.matches({ toolName: 'Bash', input: { command: 'git status' } })).toBe(true);
    expect(m.matches({ toolName: 'Bash', input: { command: 'git commit' } })).toBe(true);
    expect(m.matches({ toolName: 'Bash', input: { command: 'ls -la' } })).toBe(false);
  });

  it('Edit(/abs/**) matches file_path under /abs/', () => {
    const m = parseToolPattern({ pattern: 'Edit(/abs/**)' });
    expect(m.matches({ toolName: 'Edit', input: { file_path: '/abs/foo/bar' } })).toBe(true);
    expect(m.matches({ toolName: 'Edit', input: { file_path: '/abs/' } })).toBe(true);
    expect(m.matches({ toolName: 'Edit', input: { file_path: '/other/foo' } })).toBe(false);
  });

  it('single segment * does not cross : or /', () => {
    const m = parseToolPattern({ pattern: 'Bash(git *)' });
    expect(m.matches({ toolName: 'Bash', input: { command: 'git status' } })).toBe(true);
    const m2 = parseToolPattern({ pattern: 'Bash(git:*)' });
    expect(m2.matches({ toolName: 'Bash', input: { command: 'git:foo:bar' } })).toBe(false);
  });

  it('regex metachar escape: literal dot in path', () => {
    const m = parseToolPattern({ pattern: 'Edit(/foo.bar/*)' });
    expect(m.matches({ toolName: 'Edit', input: { file_path: '/foo.bar/baz' } })).toBe(true);
    expect(m.matches({ toolName: 'Edit', input: { file_path: '/fooXbar/baz' } })).toBe(false);
  });

  it('** glob matches across segments', () => {
    const m = parseToolPattern({ pattern: 'Edit(/src/**)' });
    expect(m.matches({ toolName: 'Edit', input: { file_path: '/src/a/b/c/d.ts' } })).toBe(true);
  });

  it.each([
    'git status; rm -rf ~',
    'git status && rm -rf ~',
    'git status || rm -rf ~',
    'git status | sh',
    'git status\nrm -rf ~',
    'git status `rm -rf ~`',
    'git status & rm -rf ~',
  ])('single * does not cross a chain operator: %j', (command) => {
    const m = parseToolPattern({ pattern: 'Bash(git *)' });
    expect(m.matches({ toolName: 'Bash', input: { command } })).toBe(false);
  });

  it('** still crosses a chain operator when a rule asks for it', () => {
    const m = parseToolPattern({ pattern: 'Bash(git **)' });
    expect(m.matches({ toolName: 'Bash', input: { command: 'git status && ls' } })).toBe(true);
  });

  it('a star between literals backtracks to the segment that fits', () => {
    const m = parseToolPattern({ pattern: 'Bash(npm run * --watch *)' });
    expect(m.matches({ toolName: 'Bash', input: { command: 'npm run a --watch --watch b' } })).toBe(
      true,
    );
    expect(m.matches({ toolName: 'Bash', input: { command: 'npm run a --watch' } })).toBe(false);
  });

  it('answers a six-wildcard rule on a hostile command', () => {
    const m = parseToolPattern({ pattern: 'Bash(*a*a*a*a*a*a*b)' });
    const command = 'a'.repeat(5_000);
    expect(m.matches({ toolName: 'Bash', input: { command } })).toBe(false);
  });
});

describe('formatToolPattern round-trip', () => {
  it('bare tool', () => {
    const p: PermissionRulePattern = { tool: 'Edit' };
    expect(formatToolPattern({ pattern: p })).toBe('Edit');
  });

  it('tool with argsMatcher', () => {
    const p: PermissionRulePattern = { tool: 'Bash', argsMatcher: 'git:*' };
    expect(formatToolPattern({ pattern: p })).toBe('Bash(git:*)');
  });

  it('wildcard', () => {
    const p: PermissionRulePattern = { tool: '*' };
    expect(formatToolPattern({ pattern: p })).toBe('*');
  });
});

describe('compiledToolMatcher', () => {
  it('compiles each formatted pattern once', () => {
    const first = compiledToolMatcher({ pattern: { tool: 'Bash', argsMatcher: 'git *' } });
    const second = compiledToolMatcher({ pattern: { tool: 'Bash', argsMatcher: 'git *' } });
    expect(second).toBe(first);
    expect(compiledToolMatcher({ pattern: { tool: 'Bash', argsMatcher: 'ls *' } })).not.toBe(first);
  });

  it('matches like a freshly parsed pattern', () => {
    const matcher = compiledToolMatcher({ pattern: { tool: 'Edit', argsMatcher: '/src/**' } });
    expect(matcher.matches({ toolName: 'Edit', input: { file_path: '/src/a/b.ts' } })).toBe(true);
    expect(matcher.matches({ toolName: 'Edit', input: { file_path: '/lib/a.ts' } })).toBe(false);
  });
});

describe('rules on Windows paths', () => {
  it.each([
    'Read(//c/work/ledger-core/**)',
    'Read(//C/Work/Ledger-Core/**)',
    'Read(C:\\work\\ledger-core\\**)',
    'Read(c:/work/ledger-core/**)',
  ])('%s holds for the same folder in every spelling', (pattern) => {
    const m = parseToolPattern({ pattern });
    for (const path of [
      'C:\\work\\ledger-core\\src\\a.ts',
      'c:/Work/ledger-core/src/a.ts',
      '\\\\?\\C:\\work\\ledger-core\\a.ts',
    ]) {
      expect(m.matches({ toolName: 'Read', input: { file_path: path } }), path).toBe(true);
    }
    for (const path of ['C:\\work\\ledger-core-old\\a.ts', 'D:\\work\\ledger-core\\a.ts']) {
      expect(m.matches({ toolName: 'Read', input: { file_path: path } }), path).toBe(false);
    }
  });

  it.each(['Edit(/c/work/**)', 'Edit(C:\\work\\**)', 'Edit(C:/work/**)'])(
    '%s holds for an edit in that folder',
    (pattern) => {
      const m = parseToolPattern({ pattern });
      expect(m.matches({ toolName: 'Edit', input: { file_path: 'c:\\Work\\a\\b.ts' } })).toBe(true);
      expect(m.matches({ toolName: 'Edit', input: { file_path: 'c:\\other\\b.ts' } })).toBe(false);
    },
  );

  it('leaves the case of a path that is not of Windows alone', () => {
    const m = parseToolPattern({ pattern: 'Read(//work/ledger-core/**)' });
    expect(m.matches({ toolName: 'Read', input: { file_path: '/Work/ledger-core/a.ts' } })).toBe(
      false,
    );
  });
});

describe('scoped read rules', () => {
  const matcher = parseToolPattern({ pattern: 'Read(//work/ledger-core/apps/billing/**)' });

  it('match Read, Grep and Glob inside the folder', () => {
    expect(
      matcher.matches({
        toolName: 'Read',
        input: { file_path: '/work/ledger-core/apps/billing/a.ts' },
      }),
    ).toBe(true);
    expect(
      matcher.matches({
        toolName: 'Grep',
        input: { pattern: 'x', path: '/work/ledger-core/apps/billing' },
      }),
    ).toBe(true);
    expect(
      matcher.matches({
        toolName: 'Glob',
        input: { pattern: '*', path: '/work/ledger-core/apps/billing/src' },
      }),
    ).toBe(true);
  });

  it('leave other folders, relative paths and other tools alone', () => {
    expect(
      matcher.matches({
        toolName: 'Grep',
        input: { pattern: 'x', path: '/work/ledger-core/apps' },
      }),
    ).toBe(false);
    expect(
      matcher.matches({ toolName: 'Grep', input: { pattern: 'x', path: 'apps/billing' } }),
    ).toBe(false);
    expect(
      matcher.matches({
        toolName: 'Edit',
        input: { file_path: '/work/ledger-core/apps/billing/a.ts' },
      }),
    ).toBe(false);
  });
});
