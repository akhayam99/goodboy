// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative, sep } from 'path';
import { describe, expect, it } from 'vitest';

const DESKTOP_SRC = join(__dirname, '..', '..');
const QUESTION = /\b(?:isWindows|currentPlatform)\(\)|navigator\.(?:userAgent|platform)\b/;
const SKIPPED_DIRECTORIES: ReadonlySet<string> = new Set(['__tests__', 'testing', 'MockScene']);

type WalkParams = {
  readonly directory: string;
};

const walk = ({ directory }: WalkParams): ReadonlyArray<string> =>
  readdirSync(directory).flatMap((entry) => {
    if (SKIPPED_DIRECTORIES.has(entry)) {
      return [];
    }
    const full = join(directory, entry);
    return statSync(full).isDirectory() ? walk({ directory: full }) : [full];
  });

const screens = (): ReadonlyArray<string> =>
  walk({ directory: DESKTOP_SRC }).filter(
    (full) => full.endsWith('.tsx') && !full.endsWith('.test.tsx'),
  );

describe('a screen asks for a thing, never for the system', () => {
  it('reads the screens, never an empty sweep', () => {
    expect(screens().length).toBeGreaterThan(0);
  });

  it('has no screen that asks which system it runs on', () => {
    const asking = screens()
      .filter((full) => QUESTION.test(readFileSync(full, 'utf8')))
      .map((full) => relative(DESKTOP_SRC, full).split(sep).join('/'));

    expect(
      asking,
      `Ask isOffered({ thing }) for a thing a system may not have, and computerWord() for its name. A new thing is a line of shared/platform/offers.ts.\n${asking.join('\n')}`,
    ).toEqual([]);
  });
});
