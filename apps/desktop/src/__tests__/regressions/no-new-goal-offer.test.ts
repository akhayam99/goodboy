// @vitest-environment node
import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import { join, relative, sep } from 'path';
import { describe, expect, it } from 'vitest';

const DESKTOP_SRC = join(__dirname, '..', '..');
const SKIPPED_DIRECTORIES: ReadonlySet<string> = new Set(['node_modules', 'dist', 'gen']);
const RETIRED = /This looks like a new goal|dismissedNewGoals|keepNewGoal|summarizerNewGoal/;
const OWN_PATH = '__tests__/regressions/no-new-goal-offer.test.ts';

type Walk = Readonly<{ directory: string }>;

const walk = ({ directory }: Walk): ReadonlyArray<string> => {
  if (!existsSync(directory)) {
    return [];
  }
  return readdirSync(directory).flatMap((entry) => {
    if (SKIPPED_DIRECTORIES.has(entry)) {
      return [];
    }
    const full = join(directory, entry);
    return statSync(full).isDirectory() ? walk({ directory: full }) : [full];
  });
};

describe('a Lead is never offered a new goal after the turn', () => {
  it('keeps the guessed new goal card, its dismissed state and its action out of the app', () => {
    const offenders = walk({ directory: DESKTOP_SRC })
      .filter((file) => /\.tsx?$/.test(file))
      .map((file) => relative(DESKTOP_SRC, file).split(sep).join('/'))
      .filter((path) => path !== OWN_PATH)
      .filter((path) => RETIRED.test(readFileSync(join(DESKTOP_SRC, path), 'utf8')));

    expect(offenders).toEqual([]);
  });

  it('matches the retired card copy and leaves the notes line alone', () => {
    expect(RETIRED.test('This looks like a new goal: x')).toBe(true);
    expect(RETIRED.test('dismissedNewGoals: {}')).toBe(true);
    expect(RETIRED.test('Notes updated')).toBe(false);
  });
});
