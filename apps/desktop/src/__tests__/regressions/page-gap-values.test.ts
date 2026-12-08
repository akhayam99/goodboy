// @vitest-environment node
import { existsSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { SPACE_PX } from '@goodboy/ui';
import { failOnSlack } from './failOnSlack';
import { readNestedBaseline, writeNestedBaseline, type NestedCounts } from './nestedBaseline';
import { pageFoldersOf } from './pageFolders';
import { IS_UPDATING } from './scanControls';

const BASELINE_FILE = 'page-gap-values.baseline.json';
const NAMED_PX: Readonly<Record<string, number>> = SPACE_PX;
const MAX_DISTINCT_VALUES = 3;
const INNER_PX_LIMIT = 4;
const GAP_VALUE = /(?<![\w-])gap-(?:[xy]-)?(\d+(?:\.\d+)?|tight|default|section|inset)(?![\w.-])/g;
const SCALE_PX: ReadonlyArray<number> = [SPACE_PX.tight, SPACE_PX.default, SPACE_PX.section];

const pxOf = ({ token }: { readonly token: string }): number =>
  NAMED_PX[token] ?? Number(token) * 4;

const gapValuesOf = ({ text }: { readonly text: string }): ReadonlyArray<number> =>
  [...text.matchAll(GAP_VALUE)]
    .map((match) => pxOf({ token: match[1] ?? '0' }))
    .filter((value) => value > INNER_PX_LIMIT);

const distinctOf = ({
  values,
}: {
  readonly values: ReadonlyArray<number>;
}): ReadonlyArray<number> => [...new Set(values)].sort((left, right) => left - right);

const excessCountsOf = ({
  values,
}: {
  readonly values: ReadonlyArray<number>;
}): Readonly<Record<string, number>> =>
  distinctOf({ values }).length > MAX_DISTINCT_VALUES
    ? Object.fromEntries(
        distinctOf({ values })
          .filter((value) => !SCALE_PX.includes(value))
          .map((value) => [String(value), values.filter((seen) => seen === value).length]),
      )
    : {};

const measure = (): NestedCounts =>
  Object.fromEntries(
    pageFoldersOf().flatMap(({ folder, files }) => {
      const excess = excessCountsOf({
        values: files.flatMap(({ text }) => gapValuesOf({ text })),
      });
      return Object.keys(excess).length > 0 ? [[folder, excess] as const] : [];
    }),
  );

describe('a page folder uses at most three gap values between blocks', () => {
  it('reads a gap value from a number or a spacing name and skips the inner 2 and 4', () => {
    const values = gapValuesOf({
      text: 'gap-2 gap-3 md:gap-x-6 gap-y-tight gap-0.5 gap-1 gap-default gap-section gap-8',
    });
    expect(distinctOf({ values })).toEqual([8, 12, 16, 24, 32]);
    expect(distinctOf({ values: gapValuesOf({ text: 'gap-inset gap-30 xgap-3' }) })).toEqual([
      24, 120,
    ]);
  });

  it('counts the values off tight, default and section only for a folder over three', () => {
    expect(excessCountsOf({ values: [8, 12, 12, 16, 24, 32, 8] })).toEqual({ '12': 2, '24': 1 });
    expect(excessCountsOf({ values: [8, 12, 16] })).toEqual({});
    expect(excessCountsOf({ values: [8, 16, 32, 32] })).toEqual({});
    expect(excessCountsOf({ values: [8, 16, 24, 32] })).toEqual({ '24': 1 });
  });

  it('finds the page folders, never an empty sweep', () => {
    expect(pageFoldersOf().length).toBeGreaterThan(30);
  });

  it.skipIf(existsSync(join(__dirname, BASELINE_FILE)))(
    'keeps every page folder on tight, default and section once the baseline is gone',
    () => {
      const off = pageFoldersOf().flatMap(({ folder, files }) =>
        distinctOf({ values: files.flatMap(({ text }) => gapValuesOf({ text })) })
          .filter((value) => !SCALE_PX.includes(value))
          .map((value) => `  - ${folder}: ${value}px`),
      );
      expect(off, off.join('\n')).toEqual([]);
    },
  );

  it('adds no gap value to a page folder beyond its baseline', () => {
    const current = measure();
    if (IS_UPDATING) {
      writeNestedBaseline({ file: BASELINE_FILE, counts: current });
      return;
    }
    const baseline = readNestedBaseline({ file: BASELINE_FILE });
    failOnSlack({ current, baseline });
    const grown = Object.entries(current).flatMap(([folder, values]) =>
      Object.entries(values).flatMap(([value, count]) => {
        const allowed = baseline[folder]?.[value] ?? 0;
        return count > allowed ? [`  - ${folder} ${value}px: ${count} (baseline ${allowed})`] : [];
      }),
    );
    expect(
      grown,
      `A folder with a PaneShell page uses tight 8, default 16 and section 32 between blocks, and never more than three values:\n${grown.join('\n')}`,
    ).toEqual([]);
  });
});
