import { existsSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

export type NestedCounts = Readonly<Record<string, Readonly<Record<string, number>>>>;

const isNestedCounts = (value: unknown): value is NestedCounts =>
  typeof value === 'object' &&
  value !== null &&
  Object.values(value).every(
    (inner: unknown) =>
      typeof inner === 'object' &&
      inner !== null &&
      Object.values(inner).every((count: unknown) => typeof count === 'number'),
  );

export const readNestedBaseline = ({ file }: { readonly file: string }): NestedCounts => {
  const path = join(__dirname, file);
  if (!existsSync(path)) {
    return {};
  }
  const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'));
  return isNestedCounts(parsed) ? parsed : {};
};

export const writeNestedBaseline = ({
  file,
  counts,
}: {
  readonly file: string;
  readonly counts: NestedCounts;
}): void => {
  writeFileSync(join(__dirname, file), `${JSON.stringify(counts, null, 2)}\n`);
};
