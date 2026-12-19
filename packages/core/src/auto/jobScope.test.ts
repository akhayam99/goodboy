import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { kindOf } from './fileKind';
import { AUTO_JOBS } from './jobs';
import { JOB_KINDS, scopeActionOf, scopeVerdictOf } from './jobScope';

const PATHS = ['src/a.ts', 'src/a.test.ts', 'docs/a.md', 'package.json'];

describe('scopeVerdictOf', () => {
  it('keeps a docs job to documentation and names the owner of the rest', () => {
    const verdict = scopeVerdictOf({ job: 'docs', changedPaths: PATHS, kindOf });
    expect(verdict.inside).toEqual(['docs/a.md']);
    expect(verdict.outside).toEqual([
      { path: 'src/a.ts', kind: 'code', owner: 'implementer' },
      { path: 'src/a.test.ts', kind: 'tests', owner: 'tester' },
      { path: 'package.json', kind: 'config', owner: 'implementer' },
    ]);
  });

  it('keeps a tester to tests', () => {
    const verdict = scopeVerdictOf({ job: 'tester', changedPaths: PATHS, kindOf });
    expect(verdict.inside).toEqual(['src/a.test.ts']);
  });

  it('lets an implementer change code, tests, config and docs', () => {
    const verdict = scopeVerdictOf({ job: 'implementer', changedPaths: PATHS, kindOf });
    expect(verdict.outside).toEqual([]);
  });

  it('puts every path of a read job outside', () => {
    for (const job of ['scout', 'planner', 'investigator', 'reviewer', 'scribe'] as const) {
      const verdict = scopeVerdictOf({ job, changedPaths: PATHS, kindOf });
      expect(verdict.inside).toEqual([]);
      expect(verdict.outside).toHaveLength(PATHS.length);
    }
  });

  it('holds a kind list for every job', () => {
    expect(Object.keys(JOB_KINDS).sort()).toEqual([...AUTO_JOBS].sort());
  });

  it('only writes a handover note until a View or Apply card exists, and leaves history to its own rule', () => {
    expect(scopeActionOf({ job: 'docs' })).toBe('note');
    expect(scopeActionOf({ job: 'tester' })).toBe('note');
    expect(scopeActionOf({ job: 'scout' })).toBe('note');
    expect(scopeActionOf({ job: 'scribe' })).toBe('note');
    expect(scopeActionOf({ job: 'git' })).toBe('none');
  });

  it('never reads the task text', () => {
    for (const file of ['fileKind.ts', 'jobScope.ts']) {
      const source = readFileSync(new URL(`./${file}`, import.meta.url), 'utf8');
      expect(source).not.toMatch(/\b(task|prompt|brief|goal|instruction|message)\b/i);
    }
  });
});
