// @vitest-environment node
import { readFileSync, readdirSync, statSync } from 'fs';
import { join, relative, sep } from 'path';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = join(__dirname, '..', '..', '..', '..', '..');
const RUST_ROOT = join(REPO_ROOT, 'apps', 'desktop', 'src-tauri', 'src');
const AGENT_READ_FOLDER = 'query_bridge';

const VERBS = [
  'is',
  'are',
  'was',
  'were',
  'will',
  'can',
  'could',
  'did',
  'does',
  'has',
  'had',
  'never',
  'only',
  'still',
  'also',
  'already',
  'always',
  'cannot',
  'gave',
  'left',
  'needs',
  'pushes',
  'reads',
  'runs',
  'sees',
  'shows',
  'tells',
  'writes',
];

const GOODBOY_SUBJECT = new RegExp(
  `"[^"\\n]*(?<!\\bWhat )\\bGoodboy (?:${VERBS.join('|')}|[a-z]+n't)\\b[^"\\n]*"`,
  'i',
);

type TextParams = {
  readonly text: string;
};

const isCaught = ({ text }: TextParams): boolean => GOODBOY_SUBJECT.test(text);

type WalkParams = {
  readonly directory: string;
};

const walk = ({ directory }: WalkParams): ReadonlyArray<string> =>
  readdirSync(directory).flatMap((entry) => {
    const full = join(directory, entry);
    if (statSync(full).isDirectory()) {
      const isSkipped =
        entry === 'tests' || entry === 'test_support' || entry === AGENT_READ_FOLDER;
      return isSkipped ? [] : walk({ directory: full });
    }
    return entry.endsWith('.rs') && !entry.startsWith('tests') ? [full] : [];
  });

const measure = (): ReadonlyArray<string> =>
  walk({ directory: RUST_ROOT }).flatMap((path) => {
    const lines = readFileSync(path, 'utf8').split('\n');
    const testStart = lines.findIndex((line) => line.trim() === '#[cfg(test)]');
    const production = testStart === -1 ? lines : lines.slice(0, testStart);
    const file = relative(REPO_ROOT, path).split(sep).join('/');
    return production
      .map((line, index) => ({ line, number: index + 1 }))
      .filter(({ line }) => isCaught({ text: line }))
      .map(({ number }) => `${file}:${number}`);
  });

describe('Rust strings the user reads never use Goodboy as the subject', () => {
  it('has none outside the agent-read folder, and no baseline to spend', () => {
    expect(measure()).toEqual([]);
  });

  it.each([
    "Goodboy can't reach github.com.",
    'Goodboy could not verify this key.',
    'the files were left, so Goodboy left it alone',
    'Goodboy never lands a merge here',
  ])('catches Goodboy as the subject: %s', (text) => {
    expect(isCaught({ text: `"${text}"` })).toBe(true);
  });

  it.each([
    'Restart Goodboy to try again.',
    'Calendar access is off for Goodboy.',
    'Written with Goodboy',
    'the calendar link id is not one Goodboy made',
  ])('leaves Goodboy as an object or a name alone: %s', (text) => {
    expect(isCaught({ text: `"${text}"` })).toBe(false);
  });
});
