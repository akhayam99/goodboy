// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  IS_UPDATING,
  grownEntries,
  nonZero,
  productSources,
  readBaseline,
  writeBaseline,
  type FileCounts,
} from './scanControls';
import { failOnSlack } from './failOnSlack';

const BASELINE_FILE = 'loading-is-a-skeleton.baseline.json';

const LOADING_WORD =
  /(?:>\s*|heading=["'])Loading\b[^<]*|(?:>\s*|['"`])(?:Checking|Reading|Fetching|Searching)(?:…|\.\.\.)/g;

const countLoadingWords = ({ text }: { readonly text: string }): number =>
  (text.match(LOADING_WORD) ?? []).length;

const measure = (): FileCounts =>
  nonZero({
    counts: Object.fromEntries(
      productSources().map(({ path, text }) => [path, countLoadingWords({ text })]),
    ),
  });

describe('loading is a skeleton, never a word on screen', () => {
  it('counts a visible Loading word and leaves a label alone', () => {
    expect(countLoadingWords({ text: '<span>Loading people</span>' })).toBe(1);
    expect(countLoadingWords({ text: '<EmptyLine>Loading</EmptyLine>' })).toBe(1);
    expect(countLoadingWords({ text: '<EmptyLine>Checking…</EmptyLine>' })).toBe(1);
    expect(countLoadingWords({ text: "const word = 'Reading…';" })).toBe(1);
    expect(countLoadingWords({ text: '<span>Fetching…</span>' })).toBe(1);
    expect(countLoadingWords({ text: '<span>Searching...</span>' })).toBe(1);
    expect(countLoadingWords({ text: '<span>Reading 3 issues</span>' })).toBe(0);
    expect(countLoadingWords({ text: '<span>Checking origin…</span>' })).toBe(0);
    expect(countLoadingWords({ text: "const copy = 'Checking out the branch';" })).toBe(0);
    expect(countLoadingWords({ text: '<div aria-label="Loading board" />' })).toBe(0);
    expect(countLoadingWords({ text: '<SkeletonRow label="Loading people" />' })).toBe(0);
  });

  it('adds no Loading word beyond the baseline, which only falls', () => {
    const current = measure();
    if (IS_UPDATING) {
      writeBaseline({ file: BASELINE_FILE, counts: current });
      return;
    }
    const baseline = readBaseline({ file: BASELINE_FILE });
    failOnSlack({ current, baseline });
    const grown = grownEntries({ current, baseline });
    expect(
      grown,
      [
        'A loading state is a skeleton (SkeletonRow, SkeletonText) with the word in',
        'its aria-label. The baseline only falls.',
        grown.join('\n'),
      ].join('\n'),
    ).toEqual([]);
  });
});
