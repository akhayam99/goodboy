// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative, sep } from 'path';
import { describe, expect, it } from 'vitest';

const SOURCE_ROOT = join(__dirname, '..', '..');
const SKIP_SEGMENTS = new Set(['__tests__', 'node_modules']);

const BANNED_PHRASES: ReadonlyArray<string> = [
  'Bring them in',
  'Bring them back',
  'Bring them into the plan',
  'Keep branch as it was',
  'Take off this branch',
  'Fold down',
  'Who reads this',
  'Fix it anyway',
  'Copy last reply',
  'Fold in',
  'Folds in',
  'Folds into',
  'Fold into',
  'fold it in',
  'Nothing below to combine with',
  'Bring it back',
  'Bring this run back',
  'Brought back',
  'Put back',
  'Putting back',
  'did not hear it',
  'Telling Auto',
  'Put on a branch',
  'Put it back on',
  'Done, forget it',
  'Move aside and restart',
  'Gone, skipped',
  'Pick up an issue',
  'Got it',
  'Talk it through',
  'Keep my reset',
  'Move my work',
  'Discard my comments',
  'Learn from my replies',
  'give it a moment',
  'View as sent to',
  'Go to the board',
  'See all shortcuts',
  'olded crumbs',
  'Fold tab list',
  'Jump to latest',
  'Stop leftovers',
];

const BANNED_LABELS: ReadonlyArray<string> = ['Keep', 'Separate', 'Stop keeping', 'Remove'];

type WalkParams = {
  readonly dir: string;
};

const sourceFilesOf = ({ dir }: WalkParams): ReadonlyArray<string> =>
  readdirSync(dir).flatMap((name) => {
    if (SKIP_SEGMENTS.has(name)) {
      return [];
    }
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      return sourceFilesOf({ dir: path });
    }
    const isSource = (name.endsWith('.ts') || name.endsWith('.tsx')) && !name.includes('.test.');
    return isSource ? [path] : [];
  });

const LABEL_PATTERN = /\blabel: '([^']+)'/g;

describe('action names say what they do', () => {
  const files = sourceFilesOf({ dir: SOURCE_ROOT }).filter(
    (path) => !path.endsWith('names.ts') || !path.includes(`shared${sep}utils`),
  );

  it('keeps every metaphor and object-less phrase out of the source', () => {
    const hits = files.flatMap((path) => {
      const source = readFileSync(path, 'utf8');
      return BANNED_PHRASES.filter((phrase) => source.includes(phrase)).map(
        (phrase) => `${relative(SOURCE_ROOT, path)}: ${phrase}`,
      );
    });
    expect(hits).toEqual([]);
  });

  it('gives every action kind a label with an object', () => {
    const hits = files
      .filter((path) => path.includes(`features${sep}actions${sep}kinds${sep}`))
      .flatMap((path) =>
        [...readFileSync(path, 'utf8').matchAll(LABEL_PATTERN)]
          .map((match) => match[1] ?? '')
          .filter((label) => BANNED_LABELS.includes(label))
          .map((label) => `${relative(SOURCE_ROOT, path)}: ${label}`),
      );
    expect(hits).toEqual([]);
  });

  it('reads a label from a kind source and knows the banned words', () => {
    const bare = "{ id: 'a', label: 'Keep' }";
    const full = "{ id: 'a', label: 'Keep branch' }";

    expect(Array.from(bare.matchAll(LABEL_PATTERN), (match) => match[1])).toEqual(['Keep']);
    expect(Array.from(full.matchAll(LABEL_PATTERN), (match) => match[1])).toEqual(['Keep branch']);
    expect(BANNED_LABELS.includes('Keep')).toBe(true);
    expect(BANNED_LABELS.includes('Keep branch')).toBe(false);
    expect(BANNED_PHRASES.some((phrase) => 'Bring them in'.includes(phrase))).toBe(true);
    expect(BANNED_PHRASES.some((phrase) => 'Open the file'.includes(phrase))).toBe(false);
  });
});
