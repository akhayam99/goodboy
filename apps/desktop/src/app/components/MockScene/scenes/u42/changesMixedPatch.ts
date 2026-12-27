type FileParams = {
  readonly path: string;
  readonly removed: ReadonlyArray<string>;
  readonly added: ReadonlyArray<string>;
};

type MovedParams = {
  readonly from: string;
  readonly to: string;
};

type SeriesParams = {
  readonly count: number;
};

const REPEATED = 212;
const CODE_NAMES = ['settleBatch', 'roundCents', 'holdPolicy', 'exportRow', 'closeDay'];
const CODE_FILES = 38;
const TEST_FILES = 21;
const CONFIG_FILES = 8;
const MOVED_FILES = 17;
const GENERATED = [
  'pnpm-lock.yaml',
  'ledger-core/pnpm-lock.yaml',
  'notify-relay/pnpm-lock.yaml',
  'payments-api/pnpm-lock.yaml',
];

const range = ({ count }: SeriesParams): ReadonlyArray<number> =>
  Array.from({ length: count }, (_, index) => index);

const editOf = ({ path, removed, added }: FileParams): string =>
  [
    `diff --git a/${path} b/${path}`,
    'index 8e4b7d0..5d2e8b1 100644',
    `--- a/${path}`,
    `+++ b/${path}`,
    `@@ -1,${removed.length + 1} +1,${added.length + 1} @@`,
    " import { roundCents } from '../money';",
    ...removed.map((line) => `-${line}`),
    ...added.map((line) => `+${line}`),
  ].join('\n');

const moveOf = ({ from, to }: MovedParams): string =>
  [
    `diff --git a/${from} b/${to}`,
    'similarity index 100%',
    `rename from ${from}`,
    `rename to ${to}`,
  ].join('\n');

const sections: ReadonlyArray<string> = [
  ...range({ count: CODE_FILES }).map((index) => {
    const name = CODE_NAMES[index] ?? `payoutStep${index}`;
    const weight = Math.max(2, 26 - index);
    return editOf({
      path: `ledger-core/src/settle/${name}.ts`,
      removed: [`export const ${name} = (cents: number) => cents;`],
      added: range({ count: weight }).map(
        (line) => `export const ${name}${line} = (cents: number) => roundCents(cents + ${line});`,
      ),
    });
  }),
  ...range({ count: TEST_FILES }).map((index) =>
    editOf({
      path: `ledger-core/src/settle/payoutStep${index}.test.ts`,
      removed: [`expect(step(${index})).toBe(${index});`],
      added: [`expect(step(${index}.5)).toBe(${index + 1});`],
    }),
  ),
  ...range({ count: REPEATED }).map((index) =>
    editOf({
      path: `ledger-core/src/postings/step${String(index + 2).padStart(3, '0')}.ts`,
      removed: ['export const step = (cents: number) => cents;'],
      added: ['export const step = (cents: number) => roundCents(cents);'],
    }),
  ),
  ...range({ count: CONFIG_FILES }).map((index) =>
    editOf({
      path: `docs/settle/part${index}.md`,
      removed: [`Part ${index} rounds at the end.`],
      added: [`Part ${index} rounds each row.`],
    }),
  ),
  ...range({ count: MOVED_FILES }).map((index) =>
    moveOf({
      from: `notify-relay/src/old/hook${index}.ts`,
      to: `notify-relay/src/hooks/hook${index}.ts`,
    }),
  ),
  ...GENERATED.map((path, index) =>
    editOf({ path, removed: [`  money: ${index}.1.0`], added: [`  money: ${index}.2.0`] }),
  ),
];

export const CHANGES_MIXED_PATCH = `${sections.join('\n')}\n`;
