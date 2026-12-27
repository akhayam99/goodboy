// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import { describe, expect, it } from 'vitest';

const FEED = join(
  __dirname,
  '..',
  '..',
  'features',
  'session',
  'components',
  'SessionWorkspace',
  'parts',
  'TimelinePane',
);
const ENTRY_DIRS: ReadonlyArray<string> = [
  join(__dirname, '..', '..', 'features', 'session', 'central', 'activity'),
  join(__dirname, '..', '..', 'features', 'session', 'components', 'WorkEntryRow'),
  join(__dirname, '..', '..', 'features', 'session', 'components', 'LeadPage', 'RunGraph'),
];
const NODE_CENTER = join(
  __dirname,
  '..',
  '..',
  '..',
  '..',
  '..',
  'packages',
  'ui',
  'src',
  'components',
  'WorkTree',
  'WorkNodeCenter.tsx',
);

const ANIMATION = /animate-(?!explode-)|spin-border/;

const listSourceFiles = (dir: string, acc: string[] = []): string[] => {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      listSourceFiles(full, acc);
      continue;
    }
    if (entry.endsWith('.tsx') || entry.endsWith('.ts')) {
      acc.push(full);
    }
  }
  return acc;
};

describe('activity feed motion', () => {
  it('leaves every animation on the rail to the running WorkNode', () => {
    const offenders: string[] = [];
    for (const file of listSourceFiles(FEED)) {
      if (file.endsWith('.test.tsx') || file.endsWith('.test.ts')) {
        continue;
      }
      readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, idx) => {
          if (ANIMATION.test(line)) {
            offenders.push(`${relative(FEED, file)}:${idx + 1} ${line.trim()}`);
          }
        });
    }
    expect(
      offenders,
      `Running is the only animated state in the feed, and it lives in WorkNode:\n${offenders.join('\n')}`,
    ).toEqual([]);
  });

  it('gates the group explode motion on motion-safe so reduced motion drops it', () => {
    const offenders: string[] = [];
    for (const file of listSourceFiles(FEED)) {
      if (file.endsWith('.test.tsx') || file.endsWith('.test.ts')) {
        continue;
      }
      readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, idx) => {
          const isUngated = /(^|[^:])animate-explode-/.test(line);
          if (isUngated) {
            offenders.push(`${relative(FEED, file)}:${idx + 1} ${line.trim()}`);
          }
        });
    }
    expect(offenders).toEqual([]);
  });

  it('gates the running dot on motion-safe so reduced motion keeps the dot and drops the pulse', () => {
    const source = readFileSync(NODE_CENTER, 'utf8');
    const pulses = source.split('\n').filter((line) => line.includes('animate-soft-pulse'));

    expect(pulses).toHaveLength(1);
    expect(pulses.every((line) => line.includes('motion-safe:animate-soft-pulse'))).toBe(true);
  });

  it('leaves every animation of the requests to the running ring', () => {
    const offenders: string[] = [];
    for (const dir of ENTRY_DIRS) {
      for (const file of listSourceFiles(dir)) {
        if (/\.test\.tsx?$/.test(file)) {
          continue;
        }
        readFileSync(file, 'utf8')
          .split('\n')
          .forEach((line, idx) => {
            if (ANIMATION.test(line)) {
              offenders.push(`${relative(dir, file)}:${idx + 1} ${line.trim()}`);
            }
          });
      }
    }
    expect(offenders).toEqual([]);
  });
});
